'use client';

import { useTranslations } from 'next-intl';
import CueShape, { type CueKind } from './CueShape';
import { useScrollAnimation } from './useScrollAnimation';
import styles from './Features.module.css';

const featureIcons = {
    radar: (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 2a10 10 0 0 1 10 10" />
            <path d="M12 2a10 10 0 0 1 7.07 17.07" />
            <circle cx="12" cy="12" r="2" />
        </svg>
    ),
    realtime: (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
    ),
    games: (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="6" width="20" height="12" rx="2" />
            <circle cx="12" cy="12" r="2" />
            <path d="M6 12h.01M18 12h.01" />
        </svg>
    ),
    customization: (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
    ),
    lightweight: (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
        </svg>
    ),
    support: (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
    ),
};

const featureKeys = ['radar', 'realtime', 'games', 'customization', 'lightweight', 'support'] as const;
const cueKinds: CueKind[] = ['steps', 'shot', 'explosion'];

export default function Features() {
    const t = useTranslations('features');
    const tChips = useTranslations('hero.video.chips');
    const [sectionRef, isVisible] = useScrollAnimation<HTMLElement>({ threshold: 0.1 });

    return (
        <section
            id="features"
            ref={sectionRef}
            data-home-section
            className={`${styles.features} ${isVisible ? styles.visible : ''}`}
        >
            <div className={styles.featuresInner}>
                <div className={styles.header} data-home-reveal="header">
                    <h2 className={styles.title}>
                        {t('title').split('VRadar').map((part, index) => (
                            index === 0 ? (
                                <span key={index}>
                                    {part}
                                    <span className={styles.titleHighlight}>VRadar</span>
                                </span>
                            ) : part
                        ))}
                    </h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <div className={styles.grid}>
                    {featureKeys.map((key, index) => (
                        <div
                            key={key}
                            data-home-reveal="item"
                            className={`${styles.card} ${styles[key]}`}
                            style={{ animationDelay: `${index * 0.1}s` }}
                        >
                            <div className={styles.iconWrapper}>
                                <div className={styles.icon}>
                                    {featureIcons[key]}
                                </div>
                            </div>
                            <h3 className={styles.cardTitle}>{t(`items.${key}.title`)}</h3>
                            <p className={styles.cardDescription}>{t(`items.${key}.description`)}</p>
                            {key === 'radar' && (
                                <ul className={styles.cueList}>
                                    {cueKinds.map((kind) => (
                                        <li key={kind} className={`${styles.cueItem} ${styles[`cue_${kind}`]}`}>
                                            <CueShape kind={kind} size={18} />
                                            {tChips(kind)}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
