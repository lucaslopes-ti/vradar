'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import styles from './Hero.module.css';

export default function Hero() {
    const t = useTranslations('hero');

    const scrollToPricing = () => {
        const element = document.getElementById('pricing');
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
    };

    const scrollToFeatures = () => {
        const element = document.getElementById('features');
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
    };

    return (
        <section className={styles.hero}>
            {/* Animated background */}
            <div className={styles.heroBackground}>
                <div className={styles.gradientOrb1} />
                <div className={styles.gradientOrb2} />
                <div className={styles.gradientOrb3} />
            </div>
            <div className={styles.heroGrid} />
            <div className={styles.scanLine} />

            <div className={styles.heroContainer}>
                {/* Left Content */}
                <div className={styles.heroContent}>
                    <span className={styles.badge}>
                        <span className={styles.badgePulse} />
                        {t('badge')}
                    </span>

                    <h1 className={styles.title}>
                        <span className={styles.titleLine}>{t('title')}</span>
                        <span className={styles.subtitle}>{t('subtitle')}</span>
                    </h1>

                    <p className={styles.description}>{t('description')}</p>

                    <p className={styles.highlight}>{t('highlight')}</p>

                    <div className={styles.ctas}>
                        <button onClick={scrollToPricing} className={styles.ctaPrimary}>
                            <span className={styles.ctaGlow} />
                            {t('cta')}
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M5 12h14M12 5l7 7-7 7" />
                            </svg>
                        </button>
                        <button onClick={scrollToFeatures} className={styles.ctaSecondary}>
                            {t('cta_secondary')}
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polygon points="5 3 19 12 5 21 5 3" />
                            </svg>
                        </button>
                    </div>

                    <div className={styles.stats}>
                        <div className={styles.stat}>
                            <div className={styles.statValue}>5K+</div>
                            <div className={styles.statLabel}>{t('stats.users')}</div>
                        </div>
                        <div className={styles.statDivider} />
                        <div className={styles.stat}>
                            <div className={styles.statValue}>50+</div>
                            <div className={styles.statLabel}>{t('stats.countries')}</div>
                        </div>
                        <div className={styles.statDivider} />
                        <div className={styles.stat}>
                            <div className={styles.statValue}>4.9</div>
                            <div className={styles.statLabel}>{t('stats.rating')}</div>
                        </div>
                    </div>
                </div>

                {/* Right - Radar Mockup */}
                <div className={styles.heroVisual}>
                    <div className={styles.radarContainer}>
                        <div className={styles.radarGlow} />
                        <Image
                            src="/images/radar-mockup.png"
                            alt="VRadar Visual Radar"
                            width={500}
                            height={500}
                            className={styles.radarImage}
                            priority
                        />
                        <div className={styles.radarSweep} />
                    </div>

                    {/* Floating labels */}
                    <div className={`${styles.floatingLabel} ${styles.labelFootsteps}`}>
                        <span className={styles.labelIcon}>👟</span>
                        <span>Passos detectados</span>
                    </div>
                    <div className={`${styles.floatingLabel} ${styles.labelGunshot}`}>
                        <span className={styles.labelIcon}>🔫</span>
                        <span>Tiros ao norte</span>
                    </div>
                    <div className={`${styles.floatingLabel} ${styles.labelExplosion}`}>
                        <span className={styles.labelIcon}>💥</span>
                        <span>Explosão próxima</span>
                    </div>
                </div>
            </div>
        </section>
    );
}
