import { useTranslations } from 'next-intl';
import CueShape, { type CueKind } from './CueShape';
import styles from './DeafFirst.module.css';

const cueKinds: CueKind[] = ['steps', 'shot', 'explosion'];

const accessIcons = {
    libras: (
        <path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8a8 8 0 0 0 16 0v-2a2 2 0 0 0-4 0" />
    ),
    captions: (
        <>
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3" />
        </>
    ),
    text: (
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    ),
    silent: (
        <>
            <path d="M11 5 6 9H2v6h4l5 4V5z" />
            <path d="m23 9-6 6M17 9l6 6" />
        </>
    ),
} as const;

const accessKeys = Object.keys(accessIcons) as Array<keyof typeof accessIcons>;

export default function DeafFirst() {
    const t = useTranslations('deafFirst');

    return (
        <section id="acessibilidade" data-home-section className={styles.section} aria-labelledby="deaf-first-title">
            <div className={styles.inner}>
                <div className={styles.header} data-home-reveal="header">
                    <p className="hud-eyebrow">{t('eyebrow')}</p>
                    <h2 id="deaf-first-title" className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <ul className={styles.cues}>
                    {cueKinds.map((kind) => (
                        <li key={kind} className={`${styles.cue} ${styles[kind]}`} data-home-reveal="item">
                            <div className={styles.cueHead}>
                                <span className={styles.cueIcon}>
                                    <CueShape kind={kind} size={28} />
                                </span>
                                <span className={styles.cueSound}>{t(`cues.${kind}.sound`)}</span>
                            </div>
                            <h3 className={styles.cueTitle}>{t(`cues.${kind}.title`)}</h3>
                            <p className={styles.cueText}>{t(`cues.${kind}.description`)}</p>
                        </li>
                    ))}
                </ul>

                <div className={styles.access} data-home-reveal="item">
                    <h3 className={styles.accessTitle}>{t('accessTitle')}</h3>
                    <ul className={styles.accessList}>
                        {accessKeys.map((key) => (
                            <li key={key} className={styles.accessItem}>
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    {accessIcons[key]}
                                </svg>
                                <span>{t(`access.${key}`)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}
