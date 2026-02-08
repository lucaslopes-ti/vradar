'use client';

import { useTranslations } from 'next-intl';
import styles from './Hero.module.css';

export default function Hero() {
    const t = useTranslations('hero');

    const scrollToPricing = () => {
        const element = document.getElementById('pricing');
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
    };

    return (
        <section className={styles.hero}>
            <div className={styles.heroBackground} />
            <div className={styles.heroGrid} />

            <div className={styles.heroContent}>
                <span className={styles.badge}>{t('badge')}</span>

                <h1 className={styles.title}>
                    <span className={styles.titleGradient}>{t('title')}</span>
                </h1>

                <p className={styles.subtitle}>{t('subtitle')}</p>

                <p className={styles.description}>{t('description')}</p>

                <p className={styles.highlight}>{t('highlight')}</p>

                <div className={styles.ctas}>
                    <button onClick={scrollToPricing} className={styles.ctaPrimary}>
                        {t('cta')}
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M5 12h14M12 5l7 7-7 7" />
                        </svg>
                    </button>
                    <a href="#features" className={styles.ctaSecondary}>
                        {t('cta_secondary')}
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                    </a>
                </div>

                <div className={styles.stats}>
                    <div className={styles.stat}>
                        <div className={styles.statValue}>5K+</div>
                        <div className={styles.statLabel}>{t('stats.users')}</div>
                    </div>
                    <div className={styles.stat}>
                        <div className={styles.statValue}>50+</div>
                        <div className={styles.statLabel}>{t('stats.countries')}</div>
                    </div>
                    <div className={styles.stat}>
                        <div className={styles.statValue}>4.9</div>
                        <div className={styles.statLabel}>{t('stats.rating')}</div>
                    </div>
                </div>
            </div>
        </section>
    );
}
