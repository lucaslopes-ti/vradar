'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import styles from './Hero.module.css';

export default function Hero() {
    const t = useTranslations('hero');
    const [isVideoLoaded, setIsVideoLoaded] = useState(false);
    const [downloadCount, setDownloadCount] = useState<number | null>(null);

    useEffect(() => {
        fetch('/api/download-count')
            .then(res => res.json())
            .then(data => setDownloadCount(data.count ?? 0))
            .catch(console.error);
    }, []);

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

                    <p className={styles.trialNote}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                            <path d="M20 6L9 17l-5-5" />
                        </svg>
                        <span>{t('trialNote')}</span>
                    </p>

                    <div className={styles.ctas}>
                        <button onClick={scrollToPricing} className={styles.ctaPrimary} aria-label={t('cta')}>
                            {t('cta')}
                        </button>
                        <button onClick={scrollToFeatures} className={styles.ctaSecondary} aria-label={t('cta_secondary')}>
                            {t('cta_secondary')}
                        </button>
                    </div>

                    {downloadCount !== null && downloadCount > 0 && (
                        <p className={styles.highlight}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ display: 'inline', verticalAlign: 'middle', marginRight: '0.4rem' }}>
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                            {downloadCount.toLocaleString()} downloads
                        </p>
                    )}
                </div>

                {/* Right - Video Demo (Lite YouTube Embed) framed as dark macOS product panel */}
                <div className={styles.heroVisual}>
                    <div className={styles.macPanel}>
                        <div className={styles.macPanelTitlebar} aria-hidden="true">
                            <span className={styles.macPanelDot} />
                            <span className={styles.macPanelDot} />
                            <span className={styles.macPanelDot} />
                        </div>
                        <div className={styles.videoDemo}>
                            <div className={styles.videoContainer}>
                                {isVideoLoaded ? (
                                    <iframe
                                        className={styles.videoEmbed}
                                        src="https://www.youtube.com/embed/IiwogwG3G6k?rel=0&modestbranding=1&showinfo=0&autoplay=1&controls=1&cc_load_policy=1&iv_load_policy=3&fs=1&disablekb=0&playsinline=1"
                                        title="VRadar - Demonstração do Software"
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                                        allowFullScreen
                                    />
                                ) : (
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
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
