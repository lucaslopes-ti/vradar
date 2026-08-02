import { NextResponse } from 'next/server';
import { getSql } from '@/lib/db';
import { computePrizePool } from '@/lib/round-robin';

const CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=120';

// GET /api/championship/prize — public prize pool + distribution for the active championship
export async function GET() {
    try {
        const db = getSql();
        const championships = await db`
            SELECT id, premium_split_top3, premium_split_top4, split_threshold,
                   inscription_fee_cents, ends_at
            FROM championships
            WHERE is_active = TRUE
            ORDER BY created_at DESC
            LIMIT 1
        `;
        const championship = championships[0];

        if (!championship) {
            const empty = NextResponse.json({
                status: 'success',
                data: {
                    pool_cents: 0,
                    currency: 'brl',
                    teams_paid: 0,
                    teams_validated: 0,
                    split_used: 'top3',
                    places: [],
                    inscription_fee_cents: 0,
                },
            });
            empty.headers.set('Cache-Control', CACHE_CONTROL);
            return empty;
        }

        const paidTeams = await db`
            SELECT amount_paid_cents
            FROM teams
            WHERE championship_id = ${championship.id}
              AND payment_status = 'paid'
              AND status != 'rejected'
        `;

        const validatedRows = await db`
            SELECT COUNT(DISTINCT t.id) AS count
            FROM teams t
            WHERE t.championship_id = ${championship.id}
              AND t.status = 'approved'
              AND t.payment_status = 'paid'
              AND NOT EXISTS (
                  SELECT 1 FROM team_players tp
                  WHERE tp.team_id = t.id AND tp.video_status != 'approved'
              )
        `;
        const teamsValidated = Number(validatedRows[0]?.count) || 0;

        const pool = computePrizePool(
            paidTeams.map((t) => ({ amount_paid_cents: Number(t.amount_paid_cents) || 0 })),
            {
                premium_split_top3: (championship.premium_split_top3 ?? {}) as Record<string, number>,
                premium_split_top4: (championship.premium_split_top4 ?? {}) as Record<string, number>,
                split_threshold: championship.split_threshold ?? Number.MAX_SAFE_INTEGER,
            },
        );

        const response = NextResponse.json({
            status: 'success',
            data: {
                pool_cents: pool.pool_cents,
                currency: pool.currency,
                teams_paid: pool.teams_paid,
                teams_validated: teamsValidated,
                split_used: pool.split_used,
                places: pool.places,
                inscription_fee_cents: championship.inscription_fee_cents ?? 0,
            },
        });
        response.headers.set('Cache-Control', CACHE_CONTROL);
        return response;
    } catch (error) {
        console.error('[championship] public prize error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
