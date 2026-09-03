'use client';

import { useMemo, useState } from 'react';
import { generateRoundRobin } from '@/lib/round-robin';
import styles from './MatchTable.module.css';

interface MatchTableStrings {
    labelTitle: string;
    labelRounds: string;
    labelMatches: string;
    labelTeamPrefix: string;
    labelLegend: string;
    labelExampleNote: string;
    labelRound: string;
    labelBye: string;
    labelDecrease: string;
    labelIncrease: string;
}

interface Props {
    locale: string;
    maxExampleTeams: number;
    strings: MatchTableStrings;
}

export default function MatchTable({ locale, maxExampleTeams, strings }: Props) {
    const [teamCount, setTeamCount] = useState(8);
    const teamIds = useMemo(() => Array.from({ length: teamCount }, (_, i) => i + 1), [teamCount]);
    const matches = useMemo(() => generateRoundRobin(teamIds), [teamIds]);

    const rounds = useMemo(() => {
        const map = new Map<number, typeof matches>();
        for (const match of matches) {
            if (!map.has(match.round_number)) {
                map.set(match.round_number, []);
            }
            map.get(match.round_number)!.push(match);
        }
        return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
    }, [matches]);

    const totalMatches = (teamCount * (teamCount - 1)) / 2;
    // Odd-sized schedules include a dummy slot: each team gets one bye and
    // the schedule therefore has N rounds rather than N - 1.
    const totalRounds = rounds.length;

    const decrease = () => setTeamCount((c) => Math.max(4, c - 2));
    const increase = () => setTeamCount((c) => Math.min(maxExampleTeams, c + 1));

    return (
        <div className={styles.wrapper}>
            <div className={styles.header}>
                <div className={styles.controls}>
                    <label htmlFor="match-team-count" className={styles.controlLabel}>
                        {strings.labelTitle}
                    </label>
                    <div className={styles.controlRow}>
                        <button
                            type="button"
                            onClick={decrease}
                            aria-label={strings.labelDecrease}
                            className={styles.controlButton}
                        >
                            −
                        </button>
                        <input
                            id="match-team-count"
                            type="range"
                            min={4}
                            max={maxExampleTeams}
                            step={1}
                            value={teamCount}
                            onChange={(e) => setTeamCount(Number(e.target.value))}
                            className={styles.slider}
                            aria-label={strings.labelTitle}
                            aria-valuetext={`${teamCount} ${strings.labelTeamPrefix}`}
                        />
                        <button
                            type="button"
                            onClick={increase}
                            aria-label={strings.labelIncrease}
                            className={styles.controlButton}
                        >
                            +
                        </button>
                    </div>
                    <span className={styles.controlValue}>
                        {teamCount} {strings.labelTeamPrefix.toLowerCase()}s
                    </span>
                </div>
                <div className={styles.stats}>
                    <span className={styles.statBadge}>
                        {totalMatches} {strings.labelMatches}
                    </span>
                    <span className={styles.statBadge}>
                        {totalRounds} {strings.labelRounds}
                    </span>
                </div>
            </div>

            <div className={styles.tableScroll}>
                <div className={styles.roundsTable}>
                    {rounds.map(([roundNumber, roundMatches]) => {
                        const playedTeams = new Set(
                            roundMatches.flatMap((match) => [match.team_a_id, match.team_b_id])
                        );
                        const byeTeams = teamIds.filter((teamId) => !playedTeams.has(teamId));

                        return (
                        <div key={roundNumber} className={styles.roundColumn}>
                            <h3 className={styles.roundHeader}>
                                {strings.labelRound} {roundNumber}
                            </h3>
                            <ul className={styles.matchList}>
                                {roundMatches.map((match, index) => (
                                    <li key={index} className={styles.matchChip}>
                                        <span className={styles.team}>
                                            {strings.labelTeamPrefix} {match.team_a_id}
                                        </span>
                                        <span className={styles.vs} aria-hidden="true">
                                            ×
                                        </span>
                                        <span className={styles.team}>
                                            {strings.labelTeamPrefix} {match.team_b_id}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            {byeTeams.length > 0 && (
                                <p className={styles.bye}>
                                    {strings.labelBye}: {byeTeams.map((teamId) => `${strings.labelTeamPrefix} ${teamId}`).join(', ')}
                                </p>
                            )}
                        </div>
                        );
                    })}
                </div>
            </div>

            <p className={styles.legend}>{strings.labelLegend}</p>
            <p className={styles.exampleNote}>{strings.labelExampleNote}</p>
        </div>
    );
}
