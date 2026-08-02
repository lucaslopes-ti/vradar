import { NextRequest, NextResponse } from 'next/server';
import { getSql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { recomputeStandingsForChampionship } from '@/lib/championship-standings';
import { audit } from '@/lib/audit';
import { log } from '@/lib/logger';

interface RouteContext {
    params: Promise<{ matchId: string }>;
}

interface MapResult {
    map: string;
    score_a: number;
    score_b: number;
}

// POST /api/admin/championship/matches/[matchId]/result — record a match result
export async function POST(request: NextRequest, { params }: RouteContext) {
    try {
        const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
        if (!token || !verifyAdminToken(token)) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const { matchId: matchIdParam } = await params;
        const matchId = parseInt(matchIdParam, 10);
        if (!Number.isInteger(matchId) || matchId <= 0) {
            return NextResponse.json(
                { status: 'error', message: 'ID de partida inválido' },
                { status: 400 }
            );
        }

        const body = await request.json().catch(() => null);
        if (!body || typeof body !== 'object') {
            return NextResponse.json(
                { status: 'error', message: 'Corpo da requisição inválido' },
                { status: 400 }
            );
        }

        const { status, score_a, score_b, map_results, forfeit_team_id } = body;

        if (status !== 'completed' && status !== 'forfeit') {
            return NextResponse.json(
                { status: 'error', message: 'Status inválido' },
                { status: 400 }
            );
        }
        if (!Number.isInteger(score_a) || !Number.isInteger(score_b) || score_a < 0 || score_b < 0) {
            return NextResponse.json(
                { status: 'error', message: 'Placar inválido' },
                { status: 400 }
            );
        }
        if (status === 'completed' && score_a === score_b) {
            return NextResponse.json(
                { status: 'error', message: 'Placar não pode ser empate' },
                { status: 400 }
            );
        }

        let parsedMapResults: MapResult[] | null = null;
        if (map_results !== undefined && map_results !== null) {
            if (!Array.isArray(map_results)) {
                return NextResponse.json(
                    { status: 'error', message: 'map_results inválido' },
                    { status: 400 }
                );
            }
            if (map_results.length === 0) {
                return NextResponse.json(
                    { status: 'error', message: 'map_results deve conter ao menos 1 mapa' },
                    { status: 400 }
                );
            }
            for (const m of map_results) {
                if (
                    !m ||
                    typeof m.map !== 'string' ||
                    m.map.length === 0 ||
                    !Number.isInteger(m.score_a) ||
                    !Number.isInteger(m.score_b) ||
                    m.score_a < 0 ||
                    m.score_b < 0
                ) {
                    return NextResponse.json(
                        { status: 'error', message: 'map_results inválido' },
                        { status: 400 }
                    );
                }
            }
            parsedMapResults = map_results as MapResult[];
            const wonA = parsedMapResults.filter((m) => m.score_a > m.score_b).length;
            const wonB = parsedMapResults.filter((m) => m.score_b > m.score_a).length;
            if (wonA !== score_a || wonB !== score_b) {
                return NextResponse.json(
                    { status: 'error', message: 'map_results não confere com o placar informado' },
                    { status: 400 }
                );
            }
        }

        const db = getSql();

        const matches = await db`SELECT * FROM championship_matches WHERE id = ${matchId}`;
        const match = matches[0];
        if (!match) {
            return NextResponse.json(
                { status: 'error', message: 'Partida não encontrada' },
                { status: 404 }
            );
        }
        if (match.status !== 'scheduled' && match.status !== 'in_progress') {
            return NextResponse.json(
                { status: 'error', message: 'Partida já encerrada' },
                { status: 409 }
            );
        }

        // Winner is always derived server-side — never trust the client.
        let finalScoreA = score_a;
        let finalScoreB = score_b;
        let finalForfeitTeamId: number | null = null;
        let finalMapResults: MapResult[] | null = parsedMapResults;
        let winnerTeamId: number;

        if (status === 'forfeit') {
            if (forfeit_team_id !== match.team_a_id && forfeit_team_id !== match.team_b_id) {
                return NextResponse.json(
                    { status: 'error', message: 'forfeit_team_id deve ser um dos times da partida' },
                    { status: 400 }
                );
            }
            finalForfeitTeamId = forfeit_team_id;
            finalMapResults = null; // forfeit uses the 1-0 maps / 13-0 rounds convention
            if (finalForfeitTeamId === match.team_a_id) {
                winnerTeamId = match.team_b_id;
                finalScoreA = 0;
                finalScoreB = 1;
            } else {
                winnerTeamId = match.team_a_id;
                finalScoreA = 1;
                finalScoreB = 0;
            }
        } else {
            winnerTeamId = finalScoreA > finalScoreB ? match.team_a_id : match.team_b_id;
        }

        // Lock the match, update it (guarded by status) and fetch every completed
        // match of the championship so standings can be recomputed consistently.
        const results = await db.transaction([
            db`SELECT * FROM championship_matches WHERE id = ${matchId} FOR UPDATE`,
            db`
                UPDATE championship_matches
                SET status = ${status},
                    score_a = ${finalScoreA},
                    score_b = ${finalScoreB},
                    map_results = ${finalMapResults ? JSON.stringify(finalMapResults) : null},
                    winner_team_id = ${winnerTeamId},
                    forfeit_team_id = ${finalForfeitTeamId},
                    completed_at = NOW(),
                    -- reported_by is an INT FK to users; admins are not users rows,
                    -- so the admin actor is recorded via audit_logs (actorLabel='admin').
                    reported_by = NULL,
                    updated_at = NOW()
                WHERE id = ${matchId}
                  AND status IN ('scheduled', 'in_progress')
                RETURNING id, championship_id, team_a_id, team_b_id
            `,
            db`
                SELECT team_a_id, team_b_id, score_a, score_b, map_results, winner_team_id,
                       status, forfeit_team_id
                FROM championship_matches
                WHERE championship_id = ${match.championship_id}
                  AND status IN ('completed', 'forfeit')
            `,
        ]);

        const lockedMatch = results[0]?.[0];
        if (!lockedMatch) {
            return NextResponse.json(
                { status: 'error', message: 'Partida não encontrada' },
                { status: 404 }
            );
        }
        const updated = results[1] ?? [];
        if (updated.length === 0) {
            return NextResponse.json(
                { status: 'error', message: 'Partida já encerrada' },
                { status: 409 }
            );
        }

        const standings = await recomputeStandingsForChampionship(
            lockedMatch.championship_id,
            results[2] ?? [],
        );

        await audit({
            action: 'match.result_recorded',
            targetType: 'match',
            targetId: matchId,
            actorType: 'admin',
            actorLabel: 'admin',
            payload: {
                score_a: finalScoreA,
                score_b: finalScoreB,
                winner_team_id: winnerTeamId,
            },
        });

        return NextResponse.json({
            status: 'success',
            data: {
                matchId,
                winner_team_id: winnerTeamId,
                standings: standings.map((s) => ({
                    team_id: s.team_id,
                    position: s.position,
                    wins: s.wins,
                    losses: s.losses,
                })),
            },
        });
    } catch (error) {
        log.error('[championship] record match result error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
