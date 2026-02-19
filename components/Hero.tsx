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
                    <h1 className={styles.title}>
                        <span className={styles.titleLine}>{t('title')}</span>
                        <span className={styles.subtitle}>{t('subtitle')}</span>
                    </h1>

                    <p className={styles.description}>{t('description')}</p>

                    <div className={styles.ctas}>
                        <button onClick={scrollToPricing} className={styles.ctaPrimary} aria-label={t('cta')}>
                            <span className={styles.ctaGlow} />
                            {t('cta')}
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                <path d="M5 12h14M12 5l7 7-7 7" />
                            </svg>
                        </button>
                        <button onClick={scrollToFeatures} className={styles.ctaSecondary} aria-label={t('cta_secondary')}>
                            {t('cta_secondary')}
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                <polygon points="5 3 19 12 5 21 5 3" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Right - Video Demo */}
                <div className={styles.heroVisual}>
                    <div className={styles.videoDemo}>
                        <h3 className={styles.videoDemoTitle}>{t('videoDemo')}</h3>
                        <div className={styles.videoContainer}>
                            <div className={styles.videoGlow} />
                            <div className={styles.videoOverlay} />
                            <iframe
                                className={styles.videoEmbed}
                                src="https://www.youtube.com/embed/IiwogwG3G6k?rel=0&modestbranding=1&showinfo=0&controls=1&cc_load_policy=1&iv_load_policy=3&fs=0&disablekb=0&color=&playsinline=1"
                                title="VRadar - Demonstração do Software"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen={false}
                                loading="lazy"
                                sandbox="allow-same-origin allow-scripts allow-popups allow-presentation"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
