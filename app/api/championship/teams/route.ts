import { NextRequest, NextResponse } from 'next/server';
import { sql, getSql } from '@/lib/db';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { getMercadoPago, getCheckoutUrl } from '@/lib/mercadopago';
import { teamRegisterSchema } from '@/lib/api-types';
import { getChampionshipRegisterUrl, getChampionshipSuccessUrl } from '@/lib/championship-urls';
import { sendTeamPaymentLinkEmail } from '@/app/api/championship/team-emails';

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
        } else {
            // Public/anonymous: never expose anything but approved + paid teams,
            // regardless of any ?status= query param. A paid but rejected or
            // disqualified team must never leak through this endpoint.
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

        const { team_name, team_tag, contact_whatsapp, contact_email, contact_discord, logo_url, players, locale, payLater } = result.data;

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

        const db = getSql();

        // ── Atomic transaction: pre-checks + insert on the same connection ──
        // The @neondatabase/serverless HTTP driver only supports non-interactive
        // transactions (an array of queries), so every pre-check is folded into
        // SQL and evaluated inside the single transaction. The FOR UPDATE lock
        // serializes concurrent registrations for the same championship, and the
        // conditional INSERT evaluates "already confirmed", "name free" and
        // "count < max_teams" atomically with the insert itself — two concurrent
        // requests can never both pass a pre-check.
        let teamId: number;
        try {
            const txResult = await db.transaction([
                // Lock the championship row (serializes concurrent registrations)
                db`SELECT max_teams FROM championships WHERE id = ${championship.id} FOR UPDATE`,
                // Retry case — delete the user's stale pending_payment team (no
                // confirmed payment) so re-registration is possible. Covers both
                // teams without a created preference and teams whose preference
                // was created but never paid (e.g. checkout was abandoned or the
                // redirect failed). Rolls back with the insert if the
                // registration does not go through.
                db`
                    DELETE FROM teams
                    WHERE championship_id = ${championship.id}
                      AND captain_user_id = ${payload.userId}
                      AND status = 'pending_payment'
                      AND mp_payment_id IS NULL
                `,
                // Conditional INSERT: only inserts if the user has no confirmed
                // team, the name is free, and count < max_teams — all atomic with
                // the insert. The UNIQUE (championship_id, name) constraint is the
                // safety net for a concurrent name conflict.
                db`
                    INSERT INTO teams (championship_id, captain_user_id, name, tag, logo_url, contact_email, contact_whatsapp, contact_discord, status, payment_status)
                    SELECT ${championship.id}, ${payload.userId}, ${team_name}, ${team_tag},
                           ${logo_url || null}, ${contact_email}, ${contact_whatsapp}, ${contact_discord || null},
                           'pending_payment', 'pending'
                    FROM championships
                    WHERE id = ${championship.id}
                      AND NOT EXISTS (
                          SELECT 1 FROM teams
                          WHERE championship_id = ${championship.id}
                            AND captain_user_id = ${payload.userId}
                            AND status IN ('pending_approval', 'approved')
                      )
                      AND NOT EXISTS (
                          SELECT 1 FROM teams
                          WHERE championship_id = ${championship.id} AND name = ${team_name}
                      )
                      AND (
                          SELECT COUNT(*)::int FROM teams
                          WHERE championship_id = ${championship.id} AND status != 'rejected'
                      ) < max_teams
                    RETURNING id
                `,
            ]);

            const lockRow = txResult[0][0] as { max_teams: number } | undefined;
            const inserted = txResult[2]?.[0] as { id: number } | undefined;

            if (!lockRow) {
                return NextResponse.json(
                    { status: 'error', message: 'Nenhum campeonato ativo no momento' },
                    { status: 404 }
                );
            }

            if (!inserted) {
                // The rejection decision was already made atomically inside the
                // transaction; the lookups below only pick a friendly message.
                const [userConfirmed, nameConflict] = await Promise.all([
                    db`
                        SELECT id FROM teams
                        WHERE championship_id = ${championship.id}
                          AND captain_user_id = ${payload.userId}
                          AND status IN ('pending_approval', 'approved')
                        LIMIT 1
                    `,
                    db`
                        SELECT id FROM teams
                        WHERE championship_id = ${championship.id} AND name = ${team_name}
                        LIMIT 1
                    `,
                ]);

                if (userConfirmed.length > 0) {
                    return NextResponse.json(
                        { status: 'error', message: 'Você já tem um time confirmado neste campeonato' },
                        { status: 409 }
                    );
                }
                if (nameConflict.length > 0) {
                    return NextResponse.json(
                        { status: 'error', message: 'Já existe um time com esse nome neste campeonato' },
                        { status: 409 }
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
            if (txError && typeof txError === 'object' && 'code' in txError && (txError as { code: string }).code === '23505') {
                return NextResponse.json(
                    { status: 'error', message: 'Já existe um time com esse nome neste campeonato' },
                    { status: 409 }
                );
            }
            throw txError;
        }

        // Insert players (outside the lock to avoid holding it during all inserts;
        // CASCADE on team delete keeps this consistent if a later step fails).
        // player.email is required by teamPlayerSchema, so it is always a non-empty
        // validated email here — never NULL.
        for (const player of players) {
            await db`
                INSERT INTO team_players (team_id, role, full_name, valorant_nick, riot_id, rank, email)
                VALUES (${teamId}, ${player.role}, ${player.full_name}, ${player.valorant_nick}, ${player.riot_id}, ${player.rank}, ${player.email})
            `;
        }

        // Create Mercado Pago preference. Single source of truth for the fee:
        // championship.inscription_fee_cents (default R$ 50 = 5000 cents).
        const origin = getAppOrigin();
        const feeCents = Number(championship.inscription_fee_cents);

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
                    // Mercado Pago rejects auto_return='approved' without
                    // binary_mode (error invalid_auto_return).
                    binary_mode: true,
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
            // Never leak internal Mercado Pago details (API error bodies, HTTP
            // statuses, response payloads) to the client — log them server-side
            // and return a generic message.
            console.error(`[championship] Team ${teamId} created but MP preference failed:`, mpError);
            return NextResponse.json(
                { status: 'error', message: 'Não foi possível gerar o link de pagamento. Tente novamente.' },
                { status: 502 }
            );
        }

        // Store the MP preference id on the team
        await sql`UPDATE teams SET mp_preference_id = ${preferenceRes.id} WHERE id = ${teamId}`;

        // The checkout URL is resolved by the configured mode (sandbox by
        // default). It never falls back to the other environment's URL, and a
        // missing expected URL fails loudly server-side while the client only
        // sees a generic message.
        let checkoutUrl: string;
        try {
            checkoutUrl = getCheckoutUrl(preferenceRes);
        } catch (urlError) {
            console.error(`[championship] Team ${teamId} MP preference missing expected checkout URL:`, urlError);
            return NextResponse.json(
                { status: 'error', message: 'Não foi possível gerar o link de pagamento. Tente novamente.' },
                { status: 502 }
            );
        }

        // Payment link email is always sent (pay now or pay later) so the captain
        // always has the link in their inbox. An email failure must not fail the
        // registration — the frontend shows the link on its success screen, so just
        // log it server-side.
        try {
            await sendTeamPaymentLinkEmail(contact_email, team_name, checkoutUrl);
        } catch (emailError) {
            console.error(`[championship] Team ${teamId} payment link email failed:`, emailError);
        }

        if (payLater) {
            return NextResponse.json({ status: 'success', checkoutUrl, teamId, payLater: true });
        }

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
