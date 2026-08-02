import { getSql } from '@/lib/db';
import { computeStandings, StandingsTeam } from '@/lib/round-robin';

/**
 * Shared standings recomputation used by both the match-result route and the
 * standalone recompute route (fixer B2).
 *
 * Given every completed/forfeit match of a championship, aggregates
 * wins/losses/map_diff/round_diff per team, feeds the pure `computeStandings`
 * helper to assign positions + tiebreaker notes, and persists the result back
 * to `championship_standings` atomically.
 *
 * `position_override` is intentionally left untouched so manual overrides
 * survive recomputes.
 */

export interface StandingsRow {
    team_id: number;
    wins: number;
    losses: number;
    map_diff: number;
    round_diff: number;
    position: number | null;
    tiebreaker_note: string | null;
}

interface MatchRow {
    team_a_id: number | null;
    team_b_id: number | null;
    score_a: number | null;
    score_b: number | null;
    map_results: unknown;
    winner_team_id: number | null;
    status?: string | null;
    forfeit_team_id?: number | null;
}

interface TeamAggregate {
    team_id: number;
    wins: number;
    losses: number;
    map_diff: number;
    round_diff: number;
    opponents_faced: number[];
}

const FORFEIT_ROUND_DIFF = 13;

function toNumber(value: unknown): number {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}

export async function recomputeStandingsForChampionship(
    championshipId: number,
    matches?: unknown[],
): Promise<StandingsRow[]> {
    const db = getSql();

    const rawMatches: unknown[] =
        matches ??
        (await db`
            SELECT team_a_id, team_b_id, score_a, score_b, map_results, winner_team_id,
                   status, forfeit_team_id
            FROM championship_matches
            WHERE championship_id = ${championshipId}
              AND status IN ('completed', 'forfeit')
        `);
    const allMatches = rawMatches as MatchRow[];

    const standingTeams = await db`
        SELECT team_id
        FROM championship_standings
        WHERE championship_id = ${championshipId}
    `;

    const aggById = new Map<number, TeamAggregate>();
    const ensure = (teamId: number): TeamAggregate => {
        let agg = aggById.get(teamId);
        if (!agg) {
            agg = {
                team_id: teamId,
                wins: 0,
                losses: 0,
                map_diff: 0,
                round_diff: 0,
                opponents_faced: [],
            };
            aggById.set(teamId, agg);
        }
        return agg;
    };

    for (const m of allMatches) {
        const a = m.team_a_id;
        const b = m.team_b_id;
        const winner = m.winner_team_id;
        if (a == null || b == null || winner == null) continue;

        const scoreA = toNumber(m.score_a);
        const scoreB = toNumber(m.score_b);
        const maps = Array.isArray(m.map_results) ? m.map_results : [];
        const isForfeit = m.status === 'forfeit' || m.forfeit_team_id != null;

        let roundDiffA: number;
        if (maps.length > 0) {
            roundDiffA = maps.reduce(
                (sum, mm: { score_a?: unknown; score_b?: unknown }) =>
                    sum + (toNumber(mm?.score_a) - toNumber(mm?.score_b)),
                0,
            );
        } else if (isForfeit) {
            // Forfeit convention: 1-0 maps / 13-0 rounds.
            roundDiffA = winner === a ? FORFEIT_ROUND_DIFF : -FORFEIT_ROUND_DIFF;
        } else {
            roundDiffA = 0;
        }
        const roundDiffB = -roundDiffA;

        const aggA = ensure(a);
        const aggB = ensure(b);
        const winnerIsA = winner === a;
        aggA.wins += winnerIsA ? 1 : 0;
        aggB.wins += winnerIsA ? 0 : 1;
        aggA.losses += winnerIsA ? 0 : 1;
        aggB.losses += winnerIsA ? 1 : 0;
        aggA.map_diff += scoreA - scoreB;
        aggB.map_diff += scoreB - scoreA;
        aggA.round_diff += roundDiffA;
        aggB.round_diff += roundDiffB;
        aggA.opponents_faced.push(b);
        aggB.opponents_faced.push(a);
    }

    // Only teams that already have a standings row are eligible for updates.
    const eligibleIds = new Set<number>(standingTeams.map((t) => t.team_id));

    const inputs: StandingsTeam[] = [...aggById.values()]
        .filter((agg) => eligibleIds.has(agg.team_id))
        .map(({ team_id, wins, losses, map_diff, round_diff, opponents_faced }) => ({
            team_id,
            wins,
            losses,
            map_diff,
            round_diff,
            opponents_faced,
        }));

    const placements = new Map(computeStandings(inputs).map((r) => [r.team_id, r]));

    const rows: StandingsRow[] = inputs.map((input) => {
        const placement = placements.get(input.team_id);
        return {
            team_id: input.team_id,
            wins: input.wins,
            losses: input.losses,
            map_diff: input.map_diff,
            round_diff: input.round_diff,
            position: placement?.position ?? null,
            tiebreaker_note: placement?.tiebreaker_note ?? null,
        };
    });

    if (rows.length > 0) {
        await db.transaction(
            rows.map((row) => db`
                UPDATE championship_standings
                SET wins = ${row.wins},
                    losses = ${row.losses},
                    map_diff = ${row.map_diff},
                    round_diff = ${row.round_diff},
                    position = ${row.position},
                    tiebreaker_note = ${row.tiebreaker_note},
                    updated_at = NOW()
                WHERE championship_id = ${championshipId} AND team_id = ${row.team_id}
            `),
        );
    }

    return rows;
}
