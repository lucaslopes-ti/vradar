import { NextRequest, NextResponse } from 'next/server';
import { getSql } from '@/lib/db';

const CACHE_CONTROL = 'public, s-maxage=30, stale-while-revalidate=60';

interface TeamInfo {
    id: number;
    name: string;
    tag: string;
    logo_url: string | null;
}

// GET /api/championship/matches — public match list for the active championship
export async function GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const roundParam = searchParams.get('round');
        const status = searchParams.get('status');

        let round: number | null = null;
        if (roundParam !== null) {
            round = parseInt(roundParam, 10);
            if (!Number.isInteger(round) || round <= 0) {
                return NextResponse.json(
                    { status: 'error', message: 'Rodada inválida' },
                    { status: 400 }
                );
            }
        }

        const db = getSql();
        const championships = await db`
            SELECT id, name, starts_at, ends_at
            FROM championships
            WHERE is_active = TRUE
            ORDER BY created_at DESC
            LIMIT 1
        `;
        const championship = championships[0];

        if (!championship) {
            const empty = NextResponse.json({
                status: 'success',
                data: { championship: null, rounds: [] },
            });
            empty.headers.set('Cache-Control', CACHE_CONTROL);
            return empty;
        }

        const query = status && round !== null
            ? db`SELECT m.id, m.round_number, m.match_number, m.team_a_id, m.team_b_id, m.score_a, m.score_b, m.status, m.scheduled_at, m.completed_at, m.winner_team_id, m.map_results FROM championship_matches m WHERE m.championship_id = ${championship.id} AND m.round_number = ${round} AND m.status = ${status} ORDER BY m.round_number, m.match_number`
            : status
            ? db`SELECT m.id, m.round_number, m.match_number, m.team_a_id, m.team_b_id, m.score_a, m.score_b, m.status, m.scheduled_at, m.completed_at, m.winner_team_id, m.map_results FROM championship_matches m WHERE m.championship_id = ${championship.id} AND m.status = ${status} ORDER BY m.round_number, m.match_number`
            : round !== null
            ? db`SELECT m.id, m.round_number, m.match_number, m.team_a_id, m.team_b_id, m.score_a, m.score_b, m.status, m.scheduled_at, m.completed_at, m.winner_team_id, m.map_results FROM championship_matches m WHERE m.championship_id = ${championship.id} AND m.round_number = ${round} ORDER BY m.round_number, m.match_number`
            : db`SELECT m.id, m.round_number, m.match_number, m.team_a_id, m.team_b_id, m.score_a, m.score_b, m.status, m.scheduled_at, m.completed_at, m.winner_team_id, m.map_results FROM championship_matches m WHERE m.championship_id = ${championship.id} ORDER BY m.round_number, m.match_number`;

        const matches = await query;

        const teams = await db`
            SELECT id, name, tag, logo_url
            FROM teams
            WHERE championship_id = ${championship.id}
        `;
        const teamById = new Map<number, TeamInfo>(
            teams.map((t) => [t.id, { id: t.id, name: t.name, tag: t.tag, logo_url: t.logo_url ?? null }]),
        );
        const teamInfo = (teamId: number | null): TeamInfo | null =>
            teamId != null && teamById.has(teamId) ? teamById.get(teamId)! : null;

        const matchesByRound = new Map<number, Array<Record<string, unknown>>>();
        for (const m of matches) {
            const list = matchesByRound.get(m.round_number) ?? [];
            list.push({
                id: m.id,
                match_number: m.match_number,
                team_a: teamInfo(m.team_a_id),
                team_b: teamInfo(m.team_b_id),
                score_a: m.score_a,
                score_b: m.score_b,
                status: m.status,
                scheduled_at: m.scheduled_at,
                completed_at: m.completed_at,
                winner_team_id: m.winner_team_id,
                map_results: m.map_results,
            });
            matchesByRound.set(m.round_number, list);
        }

        const rounds = [...matchesByRound.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([round_number, roundMatches]) => ({ round_number, matches: roundMatches }));

        const response = NextResponse.json({
            status: 'success',
            data: {
                championship: {
                    id: championship.id,
                    name: championship.name,
                    starts_at: championship.starts_at,
                    ends_at: championship.ends_at ?? null,
                },
                rounds,
            },
        });
        response.headers.set('Cache-Control', CACHE_CONTROL);
        return response;
    } catch (error) {
        console.error('[championship] public matches error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
