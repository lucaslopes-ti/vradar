'use client';

import { useMemo, useState } from 'react';
import styles from './PrizeSimulator.module.css';

interface PrizeSimulatorStrings {
    simulatorLabel: string;
    poolLabel: string;
    splitLabel: string;
    note: string;
    current: string;
    currentPool: string;
    currentEmpty: string;
    fee: string;
    formula: string;
    place1: string;
    place2: string;
    place3: string;
    place4: string;
    threshold: string;
    thresholdBadge: string;
}

interface Props {
    locale: string;
    feeAmountCents: number;
    currency: string;
    maxTeams: number;
    registeredCount: number;
    feeFormatted: string;
    strings: PrizeSimulatorStrings;
}

function formatCurrency(amount: number, locale: string, currency: string): string {
    return new Intl.NumberFormat(locale === 'pt' ? 'pt-BR' : 'en-US', {
        style: 'currency',
        currency: currency.toUpperCase(),
    }).format(amount);
}

interface SplitEntry {
    place: number;
    label: string;
    pct: number;
    color: string;
}

function getSplit(teamCount: number, strings: PrizeSimulatorStrings): SplitEntry[] {
    if (teamCount === 2) {
        return [
            { place: 1, label: strings.place1, pct: 70, color: 'var(--color-primary)' },
            { place: 2, label: strings.place2, pct: 30, color: 'var(--color-primary-dark)' },
        ];
    }
    if (teamCount <= 16) {
        return [
            { place: 1, label: strings.place1, pct: 50, color: 'var(--color-primary)' },
            { place: 2, label: strings.place2, pct: 30, color: 'var(--color-primary-dark)' },
            { place: 3, label: strings.place3, pct: 20, color: 'var(--color-text-secondary)' },
        ];
    }
    return [
        { place: 1, label: strings.place1, pct: 50, color: 'var(--color-primary)' },
        { place: 2, label: strings.place2, pct: 25, color: 'var(--color-primary-dark)' },
        { place: 3, label: strings.place3, pct: 15, color: 'var(--color-text-secondary)' },
        { place: 4, label: strings.place4, pct: 10, color: 'var(--color-warning)' },
    ];
}

export default function PrizeSimulator({
    locale,
    feeAmountCents,
    currency,
    maxTeams,
    registeredCount,
    feeFormatted,
    strings,
}: Props) {
    const [teamCount, setTeamCount] = useState(Math.max(registeredCount, 8));
    const prizePoolPerTeamCents = Math.round(feeAmountCents * 0.85); // 85% to prize pool
    const pool = (teamCount * prizePoolPerTeamCents) / 100;
    const currentPool = (registeredCount * prizePoolPerTeamCents) / 100;

    const split = useMemo(() => getSplit(teamCount, strings), [teamCount, strings]);
    const splitAriaLabel = split.map((s) => `${s.label}: ${s.pct}%`).join(', ');

    const currentPoolText = strings.currentPool.replace(
        '{amount}',
        formatCurrency(currentPool, locale, currency)
    );
    const currentText = strings.current.replace('{count}', String(registeredCount));

    return (
        <div className={styles.simulator}>
            <div className={styles.poolHeader}>
                <span className={styles.poolLabel}>{strings.poolLabel}</span>
                <span className={styles.poolValue}>{formatCurrency(pool, locale, currency)}</span>
                <span className={styles.poolFee}>{strings.fee.replace('{amount}', feeFormatted)}</span>
            </div>

            <div className={styles.sliderBox}>
                <label htmlFor="team-count-slider" className={styles.sliderLabel}>
                    {strings.simulatorLabel}{' '}
                    <span className={styles.sliderValue}>{teamCount}</span>
                </label>
                <input
                    id="team-count-slider"
                    type="range"
                    min={2}
                    max={maxTeams}
                    value={teamCount}
                    onChange={(e) => setTeamCount(Number(e.target.value))}
                    className={styles.slider}
                    aria-label={strings.simulatorLabel}
                    aria-valuetext={`${teamCount} ${strings.simulatorLabel.toLowerCase()}`}
                />
                <div className={styles.sliderTicks} aria-hidden="true">
                    <span>2</span>
                    <span>8</span>
                    <span>16</span>
                    <span>{maxTeams}</span>
                </div>
            </div>

            <div className={styles.currentNote}>
                <span className={styles.currentText}>
                    {registeredCount > 0 ? currentText : strings.currentEmpty}
                </span>
                {registeredCount > 0 && (
                    <span className={styles.currentAmount}>{currentPoolText}</span>
                )}
            </div>

            <div className={styles.splitSection}>
                <h3 className={styles.splitTitle}>{strings.splitLabel}</h3>
                <div
                    className={styles.splitBar}
                    role="img"
                    aria-label={`${strings.splitLabel}: ${splitAriaLabel}`}
                >
                    {split.map((entry) => (
                        <div
                            key={entry.place}
                            className={styles.splitSegment}
                            style={{ width: `${entry.pct}%`, backgroundColor: entry.color }}
                        >
                            <span className={styles.segmentLabel}>{entry.pct}%</span>
                        </div>
                    ))}
                </div>

                <div className={styles.splitCards}>
                    {split.map((entry) => (
                        <div
                            key={entry.place}
                            className={styles.splitCard}
                            style={{ borderTopColor: entry.color }}
                        >
                            <div className={styles.splitPlace}>{entry.label}</div>
                            <div className={styles.splitPercent}>{entry.pct}%</div>
                            <div className={styles.splitValue}>
                                {formatCurrency((pool * entry.pct) / 100, locale, currency)}
                            </div>
                        </div>
                    ))}
                </div>

                {teamCount > 16 && (
                    <p className={styles.thresholdNote}>
                        <span className={styles.thresholdBadge} aria-hidden="true">
                            {strings.thresholdBadge}
                        </span>
                        {strings.threshold}
                    </p>
                )}
            </div>

            <p className={styles.formulaNote}>{strings.formula}</p>
        </div>
    );
}
