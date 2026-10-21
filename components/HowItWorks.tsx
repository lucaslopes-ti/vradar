'use client';

import { useTranslations } from 'next-intl';
import styles from './HowItWorks.module.css';

const steps = ['step1', 'step2', 'step3'] as const;

export default function HowItWorks() {
    const t = useTranslations('howItWorks');

    return (
        <section id="how-it-works" data-home-section className={styles.howItWorks}>
            <div className={styles.inner}>
                <div className={styles.header} data-home-reveal="header">
                    <p className="hud-eyebrow">{t('eyebrow')}</p>
                    <h2 className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <ol className={styles.steps}>
                    {steps.map((key, index) => (
                        <li key={key} className={styles.step} data-home-reveal="item">
                            <div className={styles.stepNumber} aria-hidden="true">{String(index + 1).padStart(2, '0')}</div>
                            <h3 className={styles.stepTitle}>{t(`steps.${key}.title`)}</h3>
                            <p className={styles.stepDescription}>{t(`steps.${key}.description`)}</p>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
