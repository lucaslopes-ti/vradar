import { NextRequest, NextResponse } from 'next/server';
import { sql, getSql } from '@/lib/db';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { getMercadoPago } from '@/lib/mercadopago';
import { teamRegisterSchema } from '@/lib/api-types';
import { getChampionshipRegisterUrl, getChampionshipSuccessUrl } from '@/lib/championship-urls';

// Trusted, configured origin used for redirect/notification URLs. The
// client-controlled Origin header must never be used for building these URLs.
function getAppOrigin(): string {
    return (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://vradar.com.br').replace(/\/+$/, '');
}

function mapTeam(team: Record<string, unknown>) {
    return {
        id: team.id,
        name: team.name,
        tag: team.tag,
        logo_url: team.logo_url,
        captain: {
            name: team.captain_name,
            riot_id: team.captain_riot_id,
            rank: team.captain_rank,
        },
        registered_at: team.registered_at,
    };
}

// GET /api/championship/teams — List teams (public: approved + paid; authenticated: also own team)
export async function GET(request: NextRequest) {
    try {
        const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
        const payload = token ? verifyToken(token) : null;

        const statusParam = request.nextUrl.searchParams.get('status') || 'approved';

        const champs = await sql`
            SELECT id FROM championships WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1
        `;
        const championship = champs[0];

        if (!championship) {
            return NextResponse.json({ status: 'success', teams: [] });
        }

        const champId = championship.id;

        let teams;
        if (payload) {
            // Authenticated: approved + paid teams for everyone, plus the user's own team in any status
            teams = await sql`
                SELECT
                    t.id, t.name, t.tag, t.logo_url, t.created_at AS registered_at,
                    tp.full_name AS captain_name,
                    tp.valorant_nick AS captain_nick,
                    tp.riot_id AS captain_riot_id,
                    tp.rank AS captain_rank
                FROM teams t
                JOIN team_players tp ON tp.team_id = t.id AND tp.role = 'captain'
                WHERE t.championship_id = ${champId}
                  AND (
                    (t.status = 'approved' AND t.payment_status = 'paid')
                    OR t.captain_user_id = ${payload.userId}
                  )
                ORDER BY t.created_at DESC
            `;
        } else if (statusParam === 'all') {
            // Public, explicit all: any status but always paid only
            teams = await sql`
                SELECT
                    t.id, t.name, t.tag, t.logo_url, t.created_at AS registered_at,
                    tp.full_name AS captain_name,
                    tp.valorant_nick AS captain_nick,
                    tp.riot_id AS captain_riot_id,
                    tp.rank AS captain_rank
                FROM teams t
                JOIN team_players tp ON tp.team_id = t.id AND tp.role = 'captain'
                WHERE t.championship_id = ${champId}
                  AND t.payment_status = 'paid'
                ORDER BY t.created_at DESC
            `;
        } else {
            // Public default: approved + paid only
            teams = await sql`
                SELECT
                    t.id, t.name, t.tag, t.logo_url, t.created_at AS registered_at,
                    tp.full_name AS captain_name,
                    tp.valorant_nick AS captain_nick,
                    tp.riot_id AS captain_riot_id,
                    tp.rank AS captain_rank
                FROM teams t
                JOIN team_players tp ON tp.team_id = t.id AND tp.role = 'captain'
                WHERE t.championship_id = ${champId}
                  AND t.status = 'approved'
                  AND t.payment_status = 'paid'
                ORDER BY t.created_at DESC
            `;
        }

        return NextResponse.json({ status: 'success', teams: teams.map(mapTeam) });
    } catch (error) {
        console.error('[championship] Teams list error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}

// POST /api/championship/teams — Register a team and create the Mercado Pago preference
export async function POST(request: NextRequest) {
    try {
        // Auth check
        const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
        if (!token) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const payload = verifyToken(token);
        if (!payload) {
            return NextResponse.json(
                { status: 'error', message: 'Token inválido' },
                { status: 401 }
            );
        }

        // Body validation
        const rawBody = await request.json();
        const result = teamRegisterSchema.safeParse(rawBody);
        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { team_name, team_tag, contact_whatsapp, contact_email, contact_discord, logo_url, players, locale } = result.data;

        // Find the active championship
        const champs = await sql`
            SELECT * FROM championships WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1
        `;
        const championship = champs[0];

        if (!championship) {
            return NextResponse.json(
                { status: 'error', message: 'Nenhum campeonato ativo no momento' },
                { status: 404 }
            );
        }

        // Registration window checks (time-based, no need for lock)
        const now = new Date();
        const closesAt = new Date(championship.registration_closes_at);
        const opensAt = new Date(championship.registration_opens_at);

        if (now < opensAt) {
            return NextResponse.json(
                { status: 'error', message: 'As inscrições para este campeonato ainda não estão abertas' },
                { status: 404 }
            );
        }

        if (now > closesAt) {
            return NextResponse.json(
                { status: 'error', message: 'As inscrições para este campeonato já estão encerradas' },
                { status: 404 }
            );
        }

        // ── Atomic transaction: lock championship row, insert team atomically with max_teams check ──
        // The FOR UPDATE serializes concurrent registrations for the same championship.
        // The conditional INSERT (INSERT ... SELECT ... WHERE count < max_teams) is atomic
        // with the count check, so two concurrent requests can never exceed max_teams.
        // The UNIQUE (championship_id, name) constraint catches name conflicts as a safety net.
        const db = getSql();

        // Pre-check: user already has a confirmed team? (pending_approval or approved)
        const userConfirmed = await db`
            SELECT id FROM teams
            WHERE championship_id = ${championship.id}
              AND captain_user_id = ${payload.userId}
              AND status IN ('pending_approval', 'approved')
            LIMIT 1
        `;
        if (userConfirmed.length > 0) {
            return NextResponse.json(
                { status: 'error', message: 'Você já tem um time confirmado neste campeonato' },
                { status: 409 }
            );
        }

        // Pre-check: retry case — user has a pending_payment team. Delete it to allow re-registration.
        await db`
            DELETE FROM teams
            WHERE championship_id = ${championship.id}
              AND captain_user_id = ${payload.userId}
              AND status = 'pending_payment'
              AND mp_preference_id IS NULL
        `;

        // Pre-check: name conflict
        const nameConflict = await db`
            SELECT id FROM teams
            WHERE championship_id = ${championship.id} AND name = ${team_name}
            LIMIT 1
        `;
        if (nameConflict.length > 0) {
            return NextResponse.json(
                { status: 'error', message: 'Já existe um time com esse nome neste campeonato' },
                { status: 409 }
            );
        }

        // Atomic transaction
        let teamId: number;
        try {
            const txResult = await db.transaction([
                // Lock the championship row (serializes concurrent registrations)
                db`SELECT max_teams FROM championships WHERE id = ${championship.id} FOR UPDATE`,
                // Conditional INSERT: only inserts if count < max_teams (atomic with the count check)
                db`
                    INSERT INTO teams (championship_id, captain_user_id, name, tag, logo_url, contact_email, contact_whatsapp, contact_discord, status, payment_status)
                    SELECT ${championship.id}, ${payload.userId}, ${team_name}, ${team_tag},
                           ${logo_url || null}, ${contact_email}, ${contact_whatsapp}, ${contact_discord || null},
                           'pending_payment', 'pending'
                    FROM championships
                    WHERE id = ${championship.id}
                      AND (
                          SELECT COUNT(*)::int FROM teams
                          WHERE championship_id = ${championship.id} AND status != 'rejected'
                      ) < max_teams
                    RETURNING id
                `,
            ]);

            const txMaxTeams = txResult[0][0]?.max_teams as number | undefined;
            const inserted = txResult[1]?.[0] as { id: number } | undefined;

            if (!inserted) {
                if (txMaxTeams === undefined) {
                    return NextResponse.json(
                        { status: 'error', message: 'Nenhum campeonato ativo no momento' },
                        { status: 404 }
                    );
                }
                return NextResponse.json(
                    { status: 'error', message: 'Vagas esgotadas' },
                    { status: 400 }
                );
            }

            teamId = inserted.id;
        } catch (txError) {
            // UNIQUE constraint violation (race condition for name conflict)
            if (txError && typeof txError === 'object' && 'code' in txError && txError.code === '23505') {
                return NextResponse.json(
                    { status: 'error', message: 'Já existe um time com esse nome neste campeonato' },
                    { status: 409 }
                );
            }
            throw txError;
        }

        // Insert players (outside the lock to avoid holding it during all inserts;
        // CASCADE on team delete keeps this consistent if a later step fails)
        for (const player of players) {
            await db`
                INSERT INTO team_players (team_id, role, full_name, valorant_nick, riot_id, rank, email)
                VALUES (${teamId}, ${player.role}, ${player.full_name}, ${player.valorant_nick}, ${player.riot_id}, ${player.rank}, ${player.email || null})
            `;
        }

        // Create Mercado Pago preference. Single source of truth for the fee:
        // championship.inscription_fee_cents (default R$ 50 = 5000 cents).
        const origin = getAppOrigin();
        const feeCents = Number(championship.inscription_fee_cents) > 0
            ? Number(championship.inscription_fee_cents)
            : 5000;

        let preferenceRes;
        try {
            const { preference } = getMercadoPago();
            preferenceRes = await preference.create({
                body: {
                    items: [
                        {
                            id: championship.id.toString(),
                            title: `${championship.name} - Inscrição do time ${team_name}`,
                            description: 'Taxa de inscrição por time',
                            quantity: 1,
                            unit_price: feeCents / 100,
                            currency_id: 'BRL',
                        }
                    ],
                    payer: {
                        email: contact_email,
                    },
                    back_urls: {
                        success: `${origin}${getChampionshipSuccessUrl(locale)}?team_id=${teamId}`,
                        failure: `${origin}${getChampionshipRegisterUrl(locale)}`,
                        pending: `${origin}${getChampionshipRegisterUrl(locale)}`,
                    },
                    auto_return: 'approved',
                    external_reference: teamId.toString(),
                    metadata: {
                        type: 'championship_team',
                        teamId: teamId.toString(),
                        championshipId: championship.id.toString(),
                        userId: payload.userId.toString(),
                    },
                    notification_url: `${origin}/api/webhook/mercadopago`,
                }
            });
        } catch (mpError) {
            console.error(`[championship] Team ${teamId} created but MP preference failed:`, mpError);
            let errorMessage = '';
            try {
                // @ts-expect-error mp error structure
                const details = mpError?.cause || mpError?.response || mpError;
                errorMessage = JSON.stringify(details);
            } catch {
                errorMessage = String(mpError);
            }
            return NextResponse.json(
                { status: 'error', message: `Erro no Mercado Pago: ${errorMessage}` },
                { status: 500 }
            );
        }

        // Store the MP preference id on the team
        await sql`UPDATE teams SET mp_preference_id = ${preferenceRes.id} WHERE id = ${teamId}`;
        
        const isTest = process.env.MERCADOPAGO_ACCESS_TOKEN?.startsWith('TEST-');
        const checkoutUrl = isTest ? preferenceRes.sandbox_init_point : preferenceRes.init_point;

        return NextResponse.json({
            status: 'success',
            checkoutUrl,
            teamId,
        });

    } catch (error) {
        console.error('[championship] Team registration error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
