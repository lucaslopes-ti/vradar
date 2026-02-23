'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import styles from './Hero.module.css';

export default function Hero() {
    const t = useTranslations('hero');
    const [isVideoLoaded, setIsVideoLoaded] = useState(false);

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
            <div className={styles.heroBackground} />
            <div className={styles.heroGrid} />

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
                            {t('cta')}
                        </button>
                        <button onClick={scrollToFeatures} className={styles.ctaSecondary} aria-label={t('cta_secondary')}>
                            {t('cta_secondary')}
                        </button>
                    </div>
                </div>

                {/* Right - Video Demo (Lite YouTube Embed) */}
                <div className={styles.heroVisual}>
                    <div className={styles.videoDemo}>
                        <div className={styles.videoContainer}>
                            {!isVideoLoaded ? (
                                <button
                                    className={styles.videoFacade}
                                    onClick={() => setIsVideoLoaded(true)}
                                    aria-label="Play Video"
                                >
                                    <Image
                                        src="https://img.youtube.com/vi/IiwogwG3G6k/maxresdefault.jpg"
                                        alt="VRadar Demo"
                                        fill
                                        style={{ objectFit: 'cover' }}
                                        quality={85}
                                    />
                                    <div className={styles.playButtonWrapper}>
                                        <div className={styles.playButton}>
                                            <svg viewBox="0 0 24 24" fill="currentColor">
                                                <path d="M8 5v14l11-7z" />
                                            </svg>
                                        </div>
                                    </div>
                                </button>
                            ) : (
                                <iframe
                                    className={styles.videoEmbed}
                                    src="https://www.youtube.com/embed/IiwogwG3G6k?rel=0&modestbranding=1&showinfo=0&autoplay=1&controls=1&cc_load_policy=1&iv_load_policy=3&fs=1&disablekb=0&playsinline=1"
                                    title="VRadar - Demonstração do Software"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                                    allowFullScreen
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
