'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import styles from './TrialPopup.module.css';

const DISMISS_KEY = 'vradar_trial_popup_dismissed_at';
// Only show to engaged visitors: never on the first screen (Google Ads
// penalizes intrusive interstitials), after scrolling and some dwell time.
const MIN_DWELL_MS = 15000;
const MIN_SCROLL_RATIO = 0.45;
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export default function TrialPopup() {
    const t = useTranslations('trialPopup');
    const locale = useLocale();
    const [isOpen, setIsOpen] = useState(false);
    const primaryRef = useRef<HTMLAnchorElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);

    const closePopup = () => {
        globalThis.localStorage.setItem(DISMISS_KEY, String(Date.now()));
        setIsOpen(false);
        previousFocusRef.current?.focus?.();
    };

    useEffect(() => {
        const lastDismissedAt = Number(globalThis.localStorage.getItem(DISMISS_KEY) ?? 0);
        const canShowAgain = !lastDismissedAt || Date.now() - lastDismissedAt > DISMISS_COOLDOWN_MS;

        if (!canShowAgain) {
            return;
        }

        const startedAt = Date.now();
        let timer: ReturnType<typeof setTimeout> | undefined;

        const maybeOpen = () => {
            const scrollable = document.documentElement.scrollHeight - window.innerHeight;
            const ratio = scrollable > 0 ? window.scrollY / scrollable : 0;
            if (ratio < MIN_SCROLL_RATIO) return;

            window.removeEventListener('scroll', maybeOpen);
            const remaining = Math.max(0, MIN_DWELL_MS - (Date.now() - startedAt));
            timer = setTimeout(() => {
                previousFocusRef.current = document.activeElement as HTMLElement | null;
                setIsOpen(true);
            }, remaining);
        };

        window.addEventListener('scroll', maybeOpen, { passive: true });
        return () => {
            window.removeEventListener('scroll', maybeOpen);
            if (timer) clearTimeout(timer);
        };
    }, []);

    useEffect(() => {
        if (isOpen) {
            primaryRef.current?.focus();
        }
    }, [isOpen]);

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
                aria-modal="true"
                open
            >
                <button
                    type="button"
                    className={styles.closeButton}
                    onClick={closePopup}
                    aria-label={t('close')}
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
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
                    <Link ref={primaryRef} href={`/${locale}/registro`} className={styles.primaryButton} onClick={closePopup}>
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
