import { NextResponse } from 'next/server';
import { getSql } from '@/lib/db';

const CACHE_CONTROL = 'public, s-maxage=30, stale-while-revalidate=60';

// GET /api/championship/standings — public standings for the active championship
export async function GET() {
    try {
        const db = getSql();
        const championships = await db`
            SELECT id, name
            FROM championships
            WHERE is_active = TRUE
            ORDER BY created_at DESC
            LIMIT 1
        `;
        const championship = championships[0];

        if (!championship) {
            const empty = NextResponse.json({
                status: 'success',
                data: { championship: null, standings: [] },
            });
            empty.headers.set('Cache-Control', CACHE_CONTROL);
            return empty;
        }

        const rows = await db`
            SELECT s.team_id, s.wins, s.losses, s.map_diff, s.round_diff,
                   s.position, s.tiebreaker_note, s.position_override,
                   t.name, t.tag, t.logo_url
            FROM championship_standings s
            JOIN teams t ON t.id = s.team_id
            WHERE s.championship_id = ${championship.id}
            ORDER BY COALESCE(s.position_override, s.position) NULLS LAST, t.name
        `;

        const standings = rows.map((row) => ({
            team_id: row.team_id,
            position: row.position_override ?? row.position,
            position_override: row.position_override ?? null,
            wins: row.wins,
            losses: row.losses,
            map_diff: row.map_diff,
            round_diff: row.round_diff,
            tiebreaker_note: row.tiebreaker_note ?? null,
            team: {
                id: row.team_id,
                name: row.name,
                tag: row.tag,
                logo_url: row.logo_url ?? null,
            },
        }));

        const response = NextResponse.json({
            status: 'success',
            data: {
                championship: { id: championship.id, name: championship.name },
                standings,
            },
        });
        response.headers.set('Cache-Control', CACHE_CONTROL);
        return response;
    } catch (error) {
        console.error('[championship] public standings error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
