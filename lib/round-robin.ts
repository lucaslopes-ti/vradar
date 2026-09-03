/**
 * Pure round-robin helpers for the VRadar Cup.
 *
 * No database access and no external dependencies — only TypeScript, so this
 * module is trivially unit-testable and safe to run in edge runtimes.
 */

export interface RoundRobinMatch {
    round_number: number;
    match_number: number;
    team_a_id: number;
    team_b_id: number;
}

export interface StandingsTeam {
    team_id: number;
    wins: number;
    losses: number;
    map_diff: number;
    round_diff: number;
    opponents_faced: number[]; // team_ids
}

export interface StandingEntry {
    team_id: number;
    position: number;
    tiebreaker_note: string | null;
}

export interface PrizePoolTeam {
    amount_paid_cents: number;
}

export interface PrizePoolChampionship {
    premium_split_top3: Record<string, number>;
    premium_split_top4: Record<string, number>;
    split_threshold: number;
}

export interface PrizePoolResult {
    /** Net prize pool (90% of paid fees), in whole cents. */
    pool_cents: number;
    currency: 'brl';
    teams_paid: number;
    split_used: 'top3' | 'top4';
    places: Array<{ place: 1 | 2 | 3 | 4; pct: number; amount_cents: number }>;
}

/** Deterministic PRNG (mulberry32) so bracket generation is reproducible for a given seed. */
function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Right-rotate the subarray `arr[1..]` one position (circle method); `arr[0]` stays fixed. */
function rotateTail(arr: number[]): void {
    if (arr.length < 2) return;
    const last = arr[arr.length - 1];
    for (let i = arr.length - 1; i > 0; i--) {
        arr[i] = arr[i - 1];
    }
    arr[1] = last;
}

/**
 * Generate a single round-robin schedule using the circle method.
 *
 * The first team is kept fixed while the remaining teams rotate one position
 * each round, so every team plays every other team exactly once. With an odd
 * number of teams a dummy slot is appended and the team paired against it gets
 * a bye that round.
 *
 * @param teamIds Team ids to schedule. Ordering is respected unless a `seed` is
 *                provided, in which case the list is deterministically shuffled
 *                first for reproducible brackets.
 * @param seed    Optional seed for the pre-schedule shuffle.
 * @returns Matches with 1-based `round_number` and `match_number`.
 */
export function generateRoundRobin(teamIds: number[], seed?: number): RoundRobinMatch[] {
    if (teamIds.length < 2) return [];

    const ids = [...teamIds];

    // Reproducible shuffle when a seed is provided.
    if (seed !== undefined) {
        const rand = mulberry32(seed);
        for (let i = ids.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [ids[i], ids[j]] = [ids[j], ids[i]];
        }
    }

    const odd = ids.length % 2 !== 0;
    const size = odd ? ids.length + 1 : ids.length;
    const positions = [...ids];
    if (odd) positions.push(-1); // dummy slot → bye

    const numRounds = size - 1;
    const matches: RoundRobinMatch[] = [];

    for (let round = 0; round < numRounds; round++) {
        let matchNumber = 1;
        for (let p = 0; p < size / 2; p++) {
            const teamA = positions[p];
            const teamB = positions[size - 1 - p];
            if (teamA === -1 || teamB === -1) continue; // bye
            matches.push({
                round_number: round + 1,
                match_number: matchNumber++,
                team_a_id: teamA,
                team_b_id: teamB,
            });
        }
        rotateTail(positions);
    }

    return matches;
}

/**
 * Compute league standings (positions + tiebreaker notes).
 *
 * Ordering: wins (desc) → map_diff (desc) → round_diff (desc) → fewer losses →
 * team_id (stable fallback).
 *
 * Head-to-head is applied as a *note* rather than an ordering rule: the input
 * only carries `opponents_faced` (not match results), so for two tied teams we
 * can only say whether the tie can be decided by their direct confrontation.
 *
 * @param teams Per-team records.
 * @returns Entries sorted by rank with 1-based `position` (ties keep sequential
 *          positions and get an explanatory `tiebreaker_note`).
 */
export function computeStandings(teams: StandingsTeam[]): StandingEntry[] {
    const sorted = [...teams].sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.map_diff !== a.map_diff) return b.map_diff - a.map_diff;
        if (b.round_diff !== a.round_diff) return b.round_diff - a.round_diff;
        if (a.losses !== b.losses) return a.losses - b.losses;
        return a.team_id - b.team_id;
    });

    const entries: StandingEntry[] = [];
    for (let i = 0; i < sorted.length; i++) {
        const current = sorted[i];
        const prev = sorted[i - 1];
        let note: string | null = null;

        const tiedWithPrevious =
            prev &&
            prev.wins === current.wins &&
            prev.map_diff === current.map_diff &&
            prev.round_diff === current.round_diff;

        if (tiedWithPrevious) {
            const faced = prev.opponents_faced.includes(current.team_id);
            note = faced
                ? 'Empate no placar geral; desempate por confronto direto não resolvido'
                : 'Empate no placar geral; confronto direto não realizado';
            // Mark both sides of the tie.
            if (entries[i - 1]) entries[i - 1].tiebreaker_note = note;
        }

        entries.push({ team_id: current.team_id, position: i + 1, tiebreaker_note: note });
    }

    return entries;
}

const PLACE_KEYS: Record<string, 1 | 2 | 3 | 4> = {
    first: 1,
    second: 2,
    third: 3,
    fourth: 4,
};

/**
 * Share of effectively paid fees that funds the prize pool.
 *
 * Official rule: only 90% of paid fees compose the prize; the remaining 10%
 * is the platform's cut. Expressed in basis points (9000 bp = 90%) so the
 * rule can be shared without floating-point drift.
 */
export const PRIZE_POOL_SHARE_BPS = 9000;

/**
 * Net prize pool from gross paid fees.
 *
 * Applies {@link PRIZE_POOL_SHARE_BPS} and rounds once to whole cents
 * (floor), so the pool never exceeds 90% of what was actually paid.
 *
 * @param grossCents Sum of `amount_paid_cents` across paid teams.
 * @returns Net pool in whole cents.
 */
export function applyPrizePoolShare(grossCents: number): number {
    return Math.floor((grossCents * PRIZE_POOL_SHARE_BPS) / 10000);
}

export interface PrizeSplitInput {
    position: number;
    pct: number;
}

export interface PrizeSplitEntry {
    position: number;
    amount_cents: number;
}

/**
 * Split a net pool (whole cents) across positions by percentage using the
 * largest-remainder method.
 *
 * Pure and deterministic: the input is never mutated, ties in fractional
 * remainders are broken by lower position first, and the returned amounts are
 * whole cents that always sum exactly to `poolCents`.
 *
 * @param poolCents   Net pool in whole cents (non-negative).
 * @param percentages Per-position percentages in percent units (e.g. 60 = 60%).
 * @returns Per-position whole-cent amounts, sorted by position ascending.
 */
export function splitPrizePool(
    poolCents: number,
    percentages: PrizeSplitInput[]
): PrizeSplitEntry[] {
    const entries = percentages
        .map((e) => ({ position: e.position, pct: Number(e.pct) }))
        .sort((a, b) => a.position - b.position);

    if (entries.length === 0) return [];

    const allocated = entries.map((e) => {
        const exact = (poolCents * e.pct) / 100;
        return { ...e, exact, amount_cents: Math.floor(exact) };
    });

    let remainder = poolCents - allocated.reduce((sum, a) => sum + a.amount_cents, 0);

    if (remainder > 0) {
        // Hand leftover cents to the positions with the largest fractional
        // remainders; ties go to the lower position (stable sort).
        const byFraction = [...allocated].sort(
            (a, b) => b.exact - b.amount_cents - (a.exact - a.amount_cents)
        );
        let i = 0;
        while (remainder > 0) {
            byFraction[i % byFraction.length].amount_cents += 1;
            remainder -= 1;
            i += 1;
        }
    } else if (remainder < 0) {
        // Over-allocated (percentages sum above 100): take cents back from the
        // largest amounts; ties go to the lower position (stable sort).
        const byAmount = [...allocated].sort((a, b) => b.amount_cents - a.amount_cents);
        let i = 0;
        while (remainder < 0) {
            const target = byAmount[i % byAmount.length];
            if (target.amount_cents > 0) {
                target.amount_cents -= 1;
                remainder += 1;
            }
            i += 1;
        }
    }

    return allocated.map((a) => ({ position: a.position, amount_cents: a.amount_cents }));
}

/**
 * Compute the prize pool from the teams that actually paid and split it
 * according to the championship's configured percentages.
 *
 * - `pool_cents` is the net pool: 90% of the sum of every paid team's
 *   `amount_paid_cents` (see {@link applyPrizePoolShare}).
 * - If `teams_paid >= split_threshold` the top-4 split applies, otherwise top-3.
 * - Split keys are the JSONB labels `first`/`second`/`third`/`fourth`.
 * - Per-place amounts are rounded to whole cents and always sum exactly to
 *   `pool_cents` (largest-remainder allocation via {@link splitPrizePool}).
 *
 * @param paidTeams    Teams that completed payment (with `amount_paid_cents`).
 * @param championship Championship prize configuration (JSONB splits + threshold).
 * @returns Pool totals, which split was used and per-place breakdown.
 */
export function computePrizePool(
    paidTeams: PrizePoolTeam[],
    championship: PrizePoolChampionship
): PrizePoolResult {
    const gross_cents = paidTeams.reduce((sum, t) => sum + (t.amount_paid_cents ?? 0), 0);
    const pool_cents = applyPrizePoolShare(gross_cents);
    const teams_paid = paidTeams.length;
    const split_used: 'top3' | 'top4' =
        teams_paid >= championship.split_threshold ? 'top4' : 'top3';

    const split =
        split_used === 'top4' ? championship.premium_split_top4 : championship.premium_split_top3;

    const percentages = Object.entries(split)
        .map(([key, pct]) => {
            const place = PLACE_KEYS[key];
            if (place === undefined) return null;
            return { position: place, pct: Number(pct) };
        })
        .filter((x): x is { position: 1 | 2 | 3 | 4; pct: number } => x !== null);

    const splitEntries = splitPrizePool(pool_cents, percentages);
    const pctByPosition = new Map<number, number>(percentages.map((p) => [p.position, p.pct]));

    const places = splitEntries.map((entry) => ({
        place: entry.position as 1 | 2 | 3 | 4,
        pct: pctByPosition.get(entry.position) ?? 0,
        amount_cents: entry.amount_cents,
    }));

    return {
        pool_cents,
        currency: 'brl',
        teams_paid,
        split_used,
        places,
    };
}
