'use client';

import { useEffect, useState } from 'react';
import styles from './Countdown.module.css';

interface CountdownProps {
    targetDate: string;
    label: string;
    locale?: string;
}

function pad(n: number): string {
    return n.toString().padStart(2, '0');
}

export default function Countdown({ targetDate, label, locale = 'pt' }: CountdownProps) {
    const [timeLeft, setTimeLeft] = useState<number | null>(null);

    useEffect(() => {
        const target = new Date(targetDate).getTime();
        const update = () => {
            const diff = target - Date.now();
            setTimeLeft(Math.max(0, diff));
        };
        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, [targetDate]);

    if (timeLeft === null) return null;

    const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
    const hours = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);

    const accessibleTime = locale === 'pt'
        ? `${days} dias, ${hours} horas, ${minutes} minutos e ${seconds} segundos`
        : `${days} days, ${hours} hours, ${minutes} minutes and ${seconds} seconds`;

    return (
        <div className={styles.countdown} role="timer" aria-live="polite" aria-label={`${label}: ${accessibleTime}`}>
            <span className={styles.label} aria-hidden="true">{label}</span>
            <div className={styles.units} aria-hidden="true">
                <div className={styles.unit}>
                    <span className={styles.value}>{pad(days)}</span>
                    <span className={styles.unitLabel}>{locale === 'pt' ? 'dias' : 'days'}</span>
                </div>
                <div className={styles.unit}>
                    <span className={styles.value}>{pad(hours)}</span>
                    <span className={styles.unitLabel}>{locale === 'pt' ? 'hrs' : 'hrs'}</span>
                </div>
                <div className={styles.unit}>
                    <span className={styles.value}>{pad(minutes)}</span>
                    <span className={styles.unitLabel}>{locale === 'pt' ? 'min' : 'min'}</span>
                </div>
                <div className={styles.unit}>
                    <span className={styles.value}>{pad(seconds)}</span>
                    <span className={styles.unitLabel}>{locale === 'pt' ? 'seg' : 'sec'}</span>
                </div>
            </div>
        </div>
    );
}
