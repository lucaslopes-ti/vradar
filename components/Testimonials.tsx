'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useScrollAnimation } from './useScrollAnimation';
import styles from './Testimonials.module.css';

const videos = [
    {
        id: 'ZJx3_Mf3yio',
        nameKey: 'video1.name',
        descKey: 'video1.description',
    },
    {
        id: 'PKZ5fFvF8vc',
        nameKey: 'video2.name',
        descKey: 'video2.description',
    },
    {
        id: 'rwf_Au8FrpM',
        nameKey: 'video3.name',
        descKey: 'video3.description',
    },
];

export default function Testimonials() {
    const t = useTranslations('testimonials');
    const [sectionRef, isVisible] = useScrollAnimation<HTMLElement>({ threshold: 0.1 });
    const [current, setCurrent] = useState(0);
    const [loadedVideos, setLoadedVideos] = useState<Set<number>>(new Set());

    const goTo = (index: number) => {
        setCurrent(index);
    };

    const prev = () => {
        setCurrent((c) => (c === 0 ? videos.length - 1 : c - 1));
    };

    const next = () => {
        setCurrent((c) => (c === videos.length - 1 ? 0 : c + 1));
    };

    const handlePlay = (index: number) => {
        setLoadedVideos((prev) => new Set(prev).add(index));
    };

    return (
        <section
            id="testimonials"
            ref={sectionRef}
            className={`${styles.testimonials} ${isVisible ? styles.visible : ''}`}
        >
            <div className={styles.inner}>
                <div className={styles.header}>
                    <p className="hud-eyebrow">{t('eyebrow')}</p>
                    <h2 className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <div className={styles.carousel}>
                    <button className={styles.navButton} onClick={prev} aria-label={t('prev')}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                            <path d="M15 18l-6-6 6-6" />
                        </svg>
                    </button>

                    <div className={styles.slideContainer}>
                        {videos.map((video, index) => (
                            <div
                                key={video.id}
                                className={`${styles.slide} ${index === current ? styles.slideActive : ''}`}
                            >
                                <div className={styles.videoWrapper}>
                                    <div className={styles.videoContainer}>
                                        {!loadedVideos.has(index) ? (
                                            <button
                                                className={styles.videoFacade}
                                                onClick={() => handlePlay(index)}
                                                aria-label={t('play', { name: t(video.nameKey) })}
                                            >
                                                <img
                                                    src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
                                                    alt=""
                                                    width={480}
                                                    height={360}
                                                    decoding="async"
                                                    className={styles.thumbnail}
                                                    loading="lazy"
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
                                                src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0&modestbranding=1&autoplay=1&cc_load_policy=1`}
                                                title={t(video.nameKey)}
                                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                                                allowFullScreen
                                            />
                                        )}
                                    </div>
                                </div>
                                <div className={styles.videoInfo}>
                                    <h3 className={styles.videoName}>{t(video.nameKey)}</h3>
                                    <p className={styles.videoDesc}>{t(video.descKey)}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    <button className={styles.navButton} onClick={next} aria-label={t('next')}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                            <path d="M9 18l6-6-6-6" />
                        </svg>
                    </button>
                </div>

                <div className={styles.dots}>
                    {videos.map((_, index) => (
                        <button
                            key={index}
                            className={`${styles.dot} ${index === current ? styles.dotActive : ''}`}
                            onClick={() => goTo(index)}
                            aria-label={t('goTo', { index: index + 1 })}
                            aria-current={index === current ? 'true' : undefined}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
}
