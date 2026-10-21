'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import styles from './DemoVideo.module.css';

const VIDEO_ID = 'IiwogwG3G6k';

export default function DemoVideo() {
    const t = useTranslations('demo');
    const [isVideoLoaded, setIsVideoLoaded] = useState(false);
    const points = t.raw('points') as string[];

    return (
        <section id="demo" data-home-section className={styles.section} aria-labelledby="demo-title">
            <div className={styles.inner}>
                <div className={styles.copy} data-home-reveal="header">
                    <p className="hud-eyebrow">{t('eyebrow')}</p>
                    <h2 id="demo-title" className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                    <ul className={styles.points}>
                        {points.map((point) => (
                            <li key={point}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                                    <path d="M20 6L9 17l-5-5" />
                                </svg>
                                {point}
                            </li>
                        ))}
                    </ul>
                </div>

                <div className={styles.player} data-home-reveal="item">
                    <div className={styles.playerBar} aria-hidden="true">
                        <span>{t('playerLabel')}</span>
                        <span className={styles.ccBadge}>CC</span>
                    </div>
                    <div className={styles.videoContainer}>
                        {isVideoLoaded ? (
                            <iframe
                                className={styles.videoEmbed}
                                src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?rel=0&modestbranding=1&autoplay=1&controls=1&cc_load_policy=1&iv_load_policy=3&playsinline=1`}
                                title={t('videoTitle')}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                                allowFullScreen
                            />
                        ) : (
                            <button
                                type="button"
                                className={styles.videoFacade}
                                onClick={() => setIsVideoLoaded(true)}
                                aria-label={t('play')}
                            >
                                <Image
                                    src={`https://img.youtube.com/vi/${VIDEO_ID}/maxresdefault.jpg`}
                                    alt=""
                                    fill
                                    sizes="(max-width: 1024px) 100vw, 600px"
                                    style={{ objectFit: 'cover' }}
                                />
                                <span className={styles.playButton} aria-hidden="true">
                                    <svg viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M8 5v14l11-7z" />
                                    </svg>
                                </span>
                                <span className={styles.captionNote}>{t('captionNote')}</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
