'use client';

import { useTranslations } from 'next-intl';
import styles from './HowItWorks.module.css';

export default function HowItWorks() {
    const t = useTranslations('howItWorks');

    const steps = [
        { number: 1, key: 'step1' },
        { number: 2, key: 'step2' },
        { number: 3, key: 'step3' },
    ];

    return (
        <section className={styles.howItWorks}>
            <div className={styles.inner}>
                <div className={styles.header}>
                    <h2 className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <div className={styles.steps}>
                    {steps.map(({ number, key }) => (
                        <div key={key} className={styles.step}>
                            <div className={styles.stepNumber}>{number}</div>
                            <h3 className={styles.stepTitle}>{t(`steps.${key}.title`)}</h3>
                            <p className={styles.stepDescription}>{t(`steps.${key}.description`)}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
