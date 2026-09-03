import {
    generateRoundRobin,
    computePrizePool,
    applyPrizePoolShare,
    splitPrizePool,
    PRIZE_POOL_SHARE_BPS,
} from '@/lib/round-robin';

describe('generateRoundRobin', () => {
    describe.each([
        { teamCount: 5, expectedRounds: 5, expectedMatches: 10 },
        { teamCount: 7, expectedRounds: 7, expectedMatches: 21 },
    ])('with $teamCount teams', ({ teamCount, expectedRounds, expectedMatches }) => {
        const teamIds = Array.from({ length: teamCount }, (_, i) => i + 1);
        const matches = generateRoundRobin(teamIds);

        it('should produce N rounds for an odd N', () => {
            const rounds = new Set(matches.map((m) => m.round_number));
            expect(rounds.size).toBe(expectedRounds);
            expect(Math.min(...rounds)).toBe(1);
            expect(Math.max(...rounds)).toBe(expectedRounds);
        });

        it('should produce N(N-1)/2 valid matchups', () => {
            expect(matches).toHaveLength(expectedMatches);
            for (const match of matches) {
                expect(match.team_a_id).not.toBe(match.team_b_id);
                expect(teamIds).toContain(match.team_a_id);
                expect(teamIds).toContain(match.team_b_id);
            }
        });

        it('should schedule every pair exactly once', () => {
            const pairs = matches.map((m) =>
                [m.team_a_id, m.team_b_id].sort((a, b) => a - b).join('-')
            );
            expect(new Set(pairs).size).toBe(expectedMatches);

            const allPairs: string[] = [];
            for (let i = 0; i < teamIds.length; i++) {
                for (let j = i + 1; j < teamIds.length; j++) {
                    allPairs.push(`${teamIds[i]}-${teamIds[j]}`);
                }
            }
            expect(new Set(pairs)).toEqual(new Set(allPairs));
        });

        it('should have exactly one implicit bye team per round', () => {
            for (let round = 1; round <= expectedRounds; round++) {
                const roundMatches = matches.filter((m) => m.round_number === round);
                const participants = new Set<number>();
                for (const m of roundMatches) {
                    participants.add(m.team_a_id);
                    participants.add(m.team_b_id);
                }
                expect(participants.size).toBe(teamCount - 1);
                expect(teamIds.filter((id) => !participants.has(id))).toHaveLength(1);
            }
        });

        it('should give every team exactly one bye across the tournament', () => {
            const byeCounts = new Map<number, number>();
            for (let round = 1; round <= expectedRounds; round++) {
                const roundMatches = matches.filter((m) => m.round_number === round);
                const participants = new Set<number>();
                for (const m of roundMatches) {
                    participants.add(m.team_a_id);
                    participants.add(m.team_b_id);
                }
                const bye = teamIds.filter((id) => !participants.has(id));
                expect(bye).toHaveLength(1);
                byeCounts.set(bye[0], (byeCounts.get(bye[0]) ?? 0) + 1);
            }
            for (const id of teamIds) {
                expect(byeCounts.get(id)).toBe(1);
            }
        });
    });
});

describe('applyPrizePoolShare', () => {
    it('should export the official 90% share as 9000 basis points', () => {
        expect(PRIZE_POOL_SHARE_BPS).toBe(9000);
    });

    it('should return 90% of the gross paid fees', () => {
        expect(applyPrizePoolShare(10000)).toBe(9000);
        expect(applyPrizePoolShare(39500)).toBe(35550); // 5 × R$79
        expect(applyPrizePoolShare(55300)).toBe(49770); // 7 × R$79
    });

    it('should round once to whole cents (floor)', () => {
        expect(applyPrizePoolShare(0)).toBe(0);
        expect(applyPrizePoolShare(1)).toBe(0);
        expect(applyPrizePoolShare(999)).toBe(899); // 899.1 → 899
        expect(applyPrizePoolShare(11113)).toBe(10001); // 10001.7 → 10001
    });
});

describe('computePrizePool', () => {
    const top3 = { first: 60, second: 30, third: 10 };
    const top4 = { first: 50, second: 25, third: 15, fourth: 10 };

    it('should fund the pool with 90% of the paid fees', () => {
        const pool = computePrizePool(
            Array.from({ length: 5 }, () => ({ amount_paid_cents: 7900 })),
            { premium_split_top3: top3, premium_split_top4: top4, split_threshold: 6 }
        );
        expect(pool.pool_cents).toBe(35550); // 90% of 39500
        expect(pool.teams_paid).toBe(5);
        expect(pool.split_used).toBe('top3');
    });

    it('should use the top-4 split once the threshold is reached', () => {
        const pool = computePrizePool(
            Array.from({ length: 7 }, () => ({ amount_paid_cents: 7900 })),
            { premium_split_top3: top3, premium_split_top4: top4, split_threshold: 6 }
        );
        expect(pool.split_used).toBe('top4');
        expect(pool.pool_cents).toBe(49770); // 90% of 55300
    });

    it('should make the places sum exactly to the net pool (top-3)', () => {
        const pool = computePrizePool(
            Array.from({ length: 5 }, () => ({ amount_paid_cents: 7900 })),
            { premium_split_top3: top3, premium_split_top4: top4, split_threshold: 6 }
        );
        const sum = pool.places.reduce((s, p) => s + p.amount_cents, 0);
        expect(sum).toBe(pool.pool_cents);
        expect(pool.places).toEqual([
            { place: 1, pct: 60, amount_cents: 21330 },
            { place: 2, pct: 30, amount_cents: 10665 },
            { place: 3, pct: 10, amount_cents: 3555 },
        ]);
    });

    it('should distribute rounding remainders so the sum stays exact (top-4)', () => {
        const pool = computePrizePool(
            Array.from({ length: 7 }, () => ({ amount_paid_cents: 7900 })),
            { premium_split_top3: top3, premium_split_top4: top4, split_threshold: 6 }
        );
        const sum = pool.places.reduce((s, p) => s + p.amount_cents, 0);
        expect(sum).toBe(pool.pool_cents);
        // 49770 × 50/25/15/10 → 24885 / 12442.5 / 7465.5 / 4977; the leftover
        // cent goes to the largest fractional remainder (2nd place).
        expect(pool.places).toEqual([
            { place: 1, pct: 50, amount_cents: 24885 },
            { place: 2, pct: 25, amount_cents: 12443 },
            { place: 3, pct: 15, amount_cents: 7465 },
            { place: 4, pct: 10, amount_cents: 4977 },
        ]);
    });

    it('should keep the sum exact even when the pool is not divisible', () => {
        const pool = computePrizePool(
            [{ amount_paid_cents: 11113 }],
            { premium_split_top3: top3, premium_split_top4: top4, split_threshold: 2 }
        );
        expect(pool.pool_cents).toBe(10001); // floor(11113 × 0.9)
        const sum = pool.places.reduce((s, p) => s + p.amount_cents, 0);
        expect(sum).toBe(pool.pool_cents);
    });
});

describe('splitPrizePool', () => {
    it('should allocate a non-divisible pool with exact sum (largest remainder)', () => {
        const result = splitPrizePool(10001, [
            { position: 1, pct: 60 },
            { position: 2, pct: 30 },
            { position: 3, pct: 10 },
        ]);
        // 10001 × 60/30/10 → 6000.6 / 3000.3 / 1000.1; the leftover cent goes
        // to the largest fractional remainder (position 1).
        expect(result).toEqual([
            { position: 1, amount_cents: 6001 },
            { position: 2, amount_cents: 3000 },
            { position: 3, amount_cents: 1000 },
        ]);
        expect(result.reduce((s, e) => s + e.amount_cents, 0)).toBe(10001);
    });

    it('should break fractional ties deterministically by lower position', () => {
        const result = splitPrizePool(49770, [
            { position: 1, pct: 50 },
            { position: 2, pct: 25 },
            { position: 3, pct: 15 },
            { position: 4, pct: 10 },
        ]);
        // 49770 × 50/25/15/10 → 24885 / 12442.5 / 7465.5 / 4977; positions 2 and
        // 3 tie on the fractional remainder, so position 2 gets the cent.
        expect(result).toEqual([
            { position: 1, amount_cents: 24885 },
            { position: 2, amount_cents: 12443 },
            { position: 3, amount_cents: 7465 },
            { position: 4, amount_cents: 4977 },
        ]);
        expect(result.reduce((s, e) => s + e.amount_cents, 0)).toBe(49770);
    });

    it('should always sum exactly to the pool for non-divisible pools', () => {
        const pools = [1, 7, 999, 10001, 35550, 49770, 123456];
        const percentages = [
            { position: 1, pct: 50 },
            { position: 2, pct: 30 },
            { position: 3, pct: 20 },
        ];
        for (const pool of pools) {
            const result = splitPrizePool(pool, percentages);
            expect(result.reduce((s, e) => s + e.amount_cents, 0)).toBe(pool);
        }
    });

    it('should be deterministic for the same input', () => {
        const poolCents = 10001;
        const percentages = [
            { position: 1, pct: 60 },
            { position: 2, pct: 30 },
            { position: 3, pct: 10 },
        ];
        const first = splitPrizePool(poolCents, percentages);
        const second = splitPrizePool(poolCents, percentages);
        expect(first).toEqual(second);
    });

    it('should sort by position ascending regardless of input order', () => {
        const result = splitPrizePool(10001, [
            { position: 3, pct: 10 },
            { position: 1, pct: 60 },
            { position: 2, pct: 30 },
        ]);
        expect(result.map((e) => e.position)).toEqual([1, 2, 3]);
    });

    it('should handle empty percentages and a zero pool', () => {
        expect(splitPrizePool(1000, [])).toEqual([]);
        expect(splitPrizePool(0, [{ position: 1, pct: 100 }])).toEqual([
            { position: 1, amount_cents: 0 },
        ]);
    });

    it('should not mutate the input array', () => {
        const percentages = [
            { position: 2, pct: 30 },
            { position: 1, pct: 60 },
            { position: 3, pct: 10 },
        ];
        const snapshot = JSON.stringify(percentages);
        splitPrizePool(10001, percentages);
        expect(JSON.stringify(percentages)).toBe(snapshot);
    });
});