'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import styles from './TrialPopup.module.css';

const DISMISS_KEY = 'vradar_trial_popup_dismissed_at';
const SHOW_DELAY_MS = 4500;
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export default function TrialPopup() {
    const t = useTranslations('trialPopup');
    const locale = useLocale();
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        const lastDismissedAt = Number(globalThis.localStorage.getItem(DISMISS_KEY) ?? 0);
        const canShowAgain = !lastDismissedAt || Date.now() - lastDismissedAt > DISMISS_COOLDOWN_MS;

        if (!canShowAgain) {
            return;
        }

        const timer = globalThis.setTimeout(() => {
            setIsOpen(true);
        }, SHOW_DELAY_MS);

        return () => globalThis.clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                closePopup();
            }
        };

        globalThis.addEventListener('keydown', handleKeyDown);
        return () => globalThis.removeEventListener('keydown', handleKeyDown);
    }, [isOpen]);

    const closePopup = () => {
        globalThis.localStorage.setItem(DISMISS_KEY, String(Date.now()));
        setIsOpen(false);
    };

    const handleExplorePlans = () => {
        closePopup();
        const element = document.getElementById('pricing');
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
    };

    if (!isOpen) {
        return null;
    }

    return (
        <div className={styles.overlay}>
            <button
                type="button"
                className={styles.backdrop}
                aria-label={t('close')}
                onClick={closePopup}
            />

            <dialog
                className={styles.popup}
                aria-labelledby="trial-popup-title"
                aria-describedby="trial-popup-description"
                open
            >
                <button
                    type="button"
                    className={styles.closeButton}
                    onClick={closePopup}
                    aria-label={t('close')}
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                </button>

                <span className={styles.badge}>{t('badge')}</span>
                <h2 id="trial-popup-title" className={styles.title}>{t('title')}</h2>
                <p id="trial-popup-description" className={styles.description}>{t('description')}</p>

                <ul className={styles.benefits}>
                    {['benefit1', 'benefit2', 'benefit3'].map((key) => (
                        <li key={key} className={styles.benefit}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                <path d="M20 6L9 17l-5-5" />
                            </svg>
                            <span>{t(key as 'benefit1' | 'benefit2' | 'benefit3')}</span>
                        </li>
                    ))}
                </ul>

                <div className={styles.actions}>
                    <Link href={`/${locale}/registro`} className={styles.primaryButton} onClick={closePopup}>
                        {t('primaryCta')}
                    </Link>
                    <button type="button" className={styles.secondaryButton} onClick={handleExplorePlans}>
                        {t('secondaryCta')}
                    </button>
                </div>
            </dialog>
        </div>
    );
}
