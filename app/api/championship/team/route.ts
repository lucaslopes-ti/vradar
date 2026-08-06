import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { computeRegistrationStats } from '@/lib/registration';

interface LatestVideo {
    id: number;
    status: string;
    expires_at: string | null;
    rejection_reason: string | null;
}

// GET /api/championship/team — Full state of the logged-in captain's team
// for the active championship (used by the team dashboard).
export async function GET(request: NextRequest) {
    try {
        const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
        const payload = token ? verifyToken(token) : null;
        if (!payload) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        // Active championship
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

        // Team owned by the captain in the active championship
        const teams = await sql`
            SELECT * FROM teams
            WHERE championship_id = ${championship.id} AND captain_user_id = ${payload.userId}
            ORDER BY created_at DESC
            LIMIT 1
        `;
        const team = teams[0];
        if (!team) {
            return NextResponse.json(
                { status: 'error', message: 'Time não encontrado' },
                { status: 404 }
            );
        }

        // Players + latest non-deleted video per player
        const players = await sql`
            SELECT * FROM team_players WHERE team_id = ${team.id} ORDER BY id
        `;
        const videos = await sql`
            SELECT id, player_id, status, expires_at, rejection_reason
            FROM team_videos
            WHERE team_id = ${team.id} AND status != 'deleted'
            ORDER BY created_at DESC
        `;

        const latestByPlayer = new Map<number, LatestVideo>();
        for (const v of videos) {
            if (!latestByPlayer.has(v.player_id)) {
                latestByPlayer.set(v.player_id, {
                    id: v.id,
                    status: v.status,
                    expires_at: v.expires_at ?? null,
                    rejection_reason: v.rejection_reason ?? null,
                });
            }
        }

        const resultPlayers = players.map((p) => {
            const latest = latestByPlayer.get(p.id);
            return {
                id: p.id,
                role: p.role,
                full_name: p.full_name,
                valorant_nick: p.valorant_nick,
                email: p.email,
                video_status: p.video_status ?? 'missing',
                validated_at: p.validated_at ?? null,
                rejection_reason: latest?.rejection_reason ?? null,
                latest_video: latest
                    ? { id: latest.id, status: latest.status, expires_at: latest.expires_at }
                    : undefined,
            };
        });

        // Registration completeness: 1 captain + at least 4 starters, at least
        // 5 players total, and a non-empty email for every player.
        const { player_count, captain_count, starter_count, missing_email_count, registration_complete } = computeRegistrationStats(players);

        // Non-deleted video counts (useful for the dashboard).
        const total_video_count = videos.length;
        const approved_video_count = videos.filter((v) => v.status === 'approved').length;

        // all_validated is only meaningful once the team is approved and paid.
        // Until then it is always false, even if every uploaded video is approved.
        const all_validated =
            team.status === 'approved' &&
            team.payment_status === 'paid' &&
            resultPlayers.length > 0 &&
            resultPlayers.every((p) => p.video_status === 'approved');

        return NextResponse.json({
            status: 'success',
            team: {
                id: team.id,
                name: team.name,
                tag: team.tag,
                logo_url: team.logo_url,
                status: team.status,
                payment_status: team.payment_status,
                amount_paid_cents: team.amount_paid_cents ?? null,
                amount_paid_currency: team.amount_paid_currency ?? 'brl',
                paid_at: team.paid_at ?? null,
                created_at: team.created_at,
                registration_complete,
                player_count,
                captain_count,
                starter_count,
                missing_email_count,
                approved_video_count,
                total_video_count,
            },
            championship: {
                id: championship.id,
                name: championship.name,
                ends_at: championship.ends_at ?? null,
                registration_closes_at: championship.registration_closes_at,
                inscription_fee_cents: championship.inscription_fee_cents ?? 5000,
            },
            players: resultPlayers,
            all_validated,
        });
    } catch (error) {
        console.error('[championship] Team state error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
