'use client';

import { useTranslations } from 'next-intl';
import { useScrollAnimation } from './useScrollAnimation';
import styles from './HowItWorks.module.css';

export default function HowItWorks() {
    const t = useTranslations('howItWorks');
    const [sectionRef, isVisible] = useScrollAnimation<HTMLElement>({ threshold: 0.15 });

    const steps = [
        { number: 1, key: 'step1' },
        { number: 2, key: 'step2' },
        { number: 3, key: 'step3' },
    ];

    return (
        <section
            id="how-it-works"
            ref={sectionRef}
            className={`${styles.howItWorks} ${isVisible ? styles.visible : ''}`}
        >
            <div className={styles.inner}>
                <div className={styles.header}>
                    <h2 className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <div className={styles.steps}>
                    {steps.map(({ number, key }, index) => (
                        <div
                            key={key}
                            className={styles.step}
                            style={{ transitionDelay: `${index * 0.15}s` }}
                        >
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
