'use client';

import { useTranslations } from 'next-intl';
import { useScrollAnimation } from './useScrollAnimation';
import styles from './CTA.module.css';

export default function CTA() {
    const t = useTranslations('cta');
    const [sectionRef, isVisible] = useScrollAnimation<HTMLElement>({ threshold: 0.2 });

    const scrollToPricing = () => {
        const element = document.getElementById('pricing');
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
    };

    return (
        <section
            ref={sectionRef}
            className={`${styles.cta} ${isVisible ? styles.visible : ''}`}
        >
            <div className={styles.ctaBackground} />
            <div className={styles.inner}>
                <h2 className={styles.title}>{t('title')}</h2>
                <p className={styles.description}>{t('description')}</p>
                <button onClick={scrollToPricing} className={styles.button}>
                    {t('button')}
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                </button>
            </div>
        </section>
    );
}
