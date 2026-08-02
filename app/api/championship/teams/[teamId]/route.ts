import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import {
    verifyToken,
    verifyAdminToken,
    AUTH_COOKIE_NAME,
    ADMIN_COOKIE_NAME,
} from '@/lib/auth';

interface RouteContext {
    params: Promise<{ teamId: string }>;
}

// GET /api/championship/teams/[teamId]
// Public: returns team name/tag/logo/roster (no PII).
// Captain (owner) or admin: gets full contact info and player emails.
export async function GET(request: NextRequest, { params }: RouteContext) {
    try {
        const { teamId: id } = await params;
        const teamId = parseInt(id, 10);

        if (Number.isNaN(teamId)) {
            return NextResponse.json(
                { status: 'error', message: 'Time não encontrado' },
                { status: 404 }
            );
        }

        // Auth + ownership check (prevents IDOR leak of contact info)
        const userToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
        const userPayload = userToken ? verifyToken(userToken) : null;
        const adminToken = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
        const isAdmin = adminToken ? !!verifyAdminToken(adminToken) : false;

        const teams = await sql`SELECT * FROM teams WHERE id = ${teamId}`;
        const team = teams[0];

        if (!team) {
            return NextResponse.json(
                { status: 'error', message: 'Time não encontrado' },
                { status: 404 }
            );
        }

        const isOwner = userPayload && team.captain_user_id === userPayload.userId;
        const canSeePrivate = isOwner || isAdmin;

        // Public visibility: only approved + paid teams
        if (!canSeePrivate && (team.status !== 'approved' || team.payment_status !== 'paid')) {
            return NextResponse.json(
                { status: 'error', message: 'Time não encontrado' },
                { status: 404 }
            );
        }

        const players = await sql`
            SELECT * FROM team_players WHERE team_id = ${teamId} ORDER BY id
        `;

        const captain = players.find((p) => p.role === 'captain') || null;

        return NextResponse.json({
            status: 'success',
            team: {
                id: team.id,
                name: team.name,
                tag: team.tag,
                logo_url: team.logo_url,
                status: canSeePrivate ? team.status : 'approved',
                payment_status: canSeePrivate ? team.payment_status : 'paid',
                created_at: team.created_at,
                contact_email: canSeePrivate ? team.contact_email : undefined,
                contact_discord: canSeePrivate ? team.contact_discord : undefined,
                captain: captain
                    ? {
                          name: captain.full_name,
                          valorant_nick: captain.valorant_nick,
                          riot_id: captain.riot_id,
                          rank: captain.rank,
                          email: canSeePrivate ? captain.email : undefined,
                      }
                    : null,
                players: players.map((p) => ({
                    id: p.id,
                    role: p.role,
                    full_name: p.full_name,
                    valorant_nick: p.valorant_nick,
                    riot_id: p.riot_id,
                    rank: p.rank,
                    email: canSeePrivate ? p.email : undefined,
                })),
            },
        });
    } catch (error) {
        console.error('[championship] Team detail error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
