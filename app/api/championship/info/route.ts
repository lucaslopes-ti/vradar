import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

// GET /api/championship/info — Returns the active championship and its registered team count
export async function GET() {
    try {
        const rows = await sql`
            SELECT c.*, (
                SELECT COUNT(*)::int
                FROM teams t
                WHERE t.championship_id = c.id AND t.status != 'rejected'
            ) AS registered_count
            FROM championships c
            WHERE c.is_active = TRUE
            ORDER BY c.created_at DESC
            LIMIT 1
        `;

        const championship = rows[0];

        if (!championship) {
            return NextResponse.json(
                { status: 'error', message: 'Nenhum campeonato ativo no momento' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            status: 'success',
            championship: {
                id: championship.id,
                name: championship.name,
                description: championship.description,
                starts_at: championship.starts_at,
                ends_at: championship.ends_at,
                registration_closes_at: championship.registration_closes_at,
                max_teams: championship.max_teams,
                prize_pool: championship.prize_pool,
                format: championship.format,
                rules_url: championship.rules_url,
                registered_count: championship.registered_count,
            },
        }, {
            headers: {
                // Cache public championship info to reduce DB load on landing page hits
                'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
            },
        });
    } catch (error) {
        console.error('[championship] Info error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
