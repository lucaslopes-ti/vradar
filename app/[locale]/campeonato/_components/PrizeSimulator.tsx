'use client';

import { useMemo, useState } from 'react';
import { applyPrizePoolShare, splitPrizePool } from '@/lib/round-robin';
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
    currentPoolCents: number;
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
            { place: 2, label: strings.place2, pct: 30, color: 'var(--color-warning)' },
        ];
    }
    if (teamCount <= 16) {
        return [
            { place: 1, label: strings.place1, pct: 50, color: 'var(--color-primary)' },
            { place: 2, label: strings.place2, pct: 30, color: 'var(--color-warning)' },
            { place: 3, label: strings.place3, pct: 20, color: 'var(--factory-support)' },
        ];
    }
    return [
        { place: 1, label: strings.place1, pct: 50, color: 'var(--color-primary)' },
        { place: 2, label: strings.place2, pct: 25, color: 'var(--color-warning)' },
        { place: 3, label: strings.place3, pct: 15, color: 'var(--factory-support)' },
        { place: 4, label: strings.place4, pct: 10, color: 'var(--color-text-secondary)' },
    ];
}

export default function PrizeSimulator({
    locale,
    feeAmountCents,
    currency,
    maxTeams,
    registeredCount,
    currentPoolCents,
    feeFormatted,
    strings,
}: Props) {
    const [teamCount, setTeamCount] = useState(Math.max(registeredCount, 6));
    const poolCents = applyPrizePoolShare(teamCount * feeAmountCents);
    const pool = poolCents / 100;

    const split = useMemo(() => getSplit(teamCount, strings), [teamCount, strings]);
    const prizeAmounts = useMemo(
        () => new Map(
            splitPrizePool(
                poolCents,
                split.map(({ place, pct }) => ({ position: place, pct }))
            ).map(({ position, amount_cents }) => [position, amount_cents])
        ),
        [poolCents, split]
    );
    const splitAriaLabel = split.map((s) => `${s.label}: ${s.pct}%`).join(', ');

    const currentPoolText = strings.currentPool.replace(
        '{amount}',
        formatCurrency(currentPoolCents / 100, locale, currency)
    );
    const currentText = strings.current;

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
                    <span>6</span>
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
                                {formatCurrency(
                                    (prizeAmounts.get(entry.place) ?? 0) / 100,
                                    locale,
                                    currency
                                )}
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
