import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';

// GET /api/admin/championship/teams — List all teams (any status) with their players
export async function GET(request: NextRequest) {
    try {
        const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;

        if (!token || !verifyAdminToken(token)) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const teams = await sql`
            SELECT t.*, c.name AS championship_name
            FROM teams t
            JOIN championships c ON c.id = t.championship_id
            ORDER BY t.created_at DESC
        `;

        if (teams.length === 0) {
            return NextResponse.json({ status: 'success', teams: [] });
        }

        const players = await sql`
            SELECT * FROM team_players ORDER BY team_id, id
        `;

        const playersByTeam: Record<number, typeof players> = {};
        for (const p of players) {
            if (!playersByTeam[p.team_id]) playersByTeam[p.team_id] = [];
            playersByTeam[p.team_id].push(p);
        }

        const result = teams.map((t) => {
            const teamPlayers = playersByTeam[t.id] || [];
            const captain = teamPlayers.find((p) => p.role === 'captain') || null;

            return {
                id: t.id,
                name: t.name,
                tag: t.tag,
                logo_url: t.logo_url,
                contact_email: t.contact_email,
                contact_discord: t.contact_discord,
                status: t.status,
                payment_status: t.payment_status,
                stripe_session_id: t.stripe_session_id,
                stripe_payment_intent_id: t.stripe_payment_intent_id,
                mp_preference_id: t.mp_preference_id,
                mp_payment_id: t.mp_payment_id,
                amount_paid_cents: t.amount_paid_cents,
                amount_paid_currency: t.amount_paid_currency,
                paid_at: t.paid_at,
                approved_at: t.approved_at,
                rejected_reason: t.rejected_reason,
                created_at: t.created_at,
                updated_at: t.updated_at,
                championship_id: t.championship_id,
                championship_name: t.championship_name,
                captain: captain
                    ? {
                          name: captain.full_name,
                          valorant_nick: captain.valorant_nick,
                          riot_id: captain.riot_id,
                          rank: captain.rank,
                          email: captain.email,
                      }
                    : null,
                players: teamPlayers.map((p) => ({
                    id: p.id,
                    role: p.role,
                    full_name: p.full_name,
                    valorant_nick: p.valorant_nick,
                    riot_id: p.riot_id,
                    rank: p.rank,
                    email: p.email,
                })),
            };
        });

        return NextResponse.json({ status: 'success', teams: result });
    } catch (error) {
        console.error('[championship] Admin teams error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
