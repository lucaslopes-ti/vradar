'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import styles from './Hero.module.css';

export default function Hero() {
    const t = useTranslations('hero');
    const [isVideoLoaded, setIsVideoLoaded] = useState(false);
    const [downloadCount, setDownloadCount] = useState<number | null>(null);
    const heroRef = useRef<HTMLElement>(null);
    const pathRef = useRef<SVGPathElement>(null);
    const markerRef = useRef<SVGGElement>(null);
    const titleTextRef = useRef<HTMLSpanElement>(null);
    const subtitle = t('subtitle');

    useEffect(() => {
        fetch('/api/download-count')
            .then(res => res.json())
            .then(data => setDownloadCount(data.count ?? 0))
            .catch(console.error);
    }, []);

    useLayoutEffect(() => {
        gsap.registerPlugin(DrawSVGPlugin, MotionPathPlugin, ScrollTrigger, SplitText);

        const hero = heroRef.current;
        const path = pathRef.current;
        const marker = markerRef.current;
        const titleText = titleTextRef.current;

        if (!hero || !path || !marker || !titleText) return;

        const media = gsap.matchMedia();
        const context = gsap.context(() => {
            const markerPath = {
                path,
                align: path,
                alignOrigin: [0.5, 0.5],
            };

            media.add('(prefers-reduced-motion: no-preference)', () => {
                const splitTitle = SplitText.create(titleText, { type: 'chars' });
                const timeline = gsap.timeline({
                    scrollTrigger: {
                        trigger: hero,
                        start: 'top bottom',
                        once: true,
                    },
                });

                gsap.set(path, { drawSVG: '0%' });
                gsap.set(marker, {
                    autoAlpha: 0,
                    motionPath: { ...markerPath, start: 0, end: 0 },
                });

                timeline
                    .from(splitTitle.chars, {
                        autoAlpha: 0,
                        duration: 0.9,
                        ease: 'power3.out',
                        rotationX: -65,
                        stagger: 0.075,
                        transformOrigin: '50% 100%',
                        yPercent: 105,
                    }, 0.1)
                    .from(`.${styles.subtitle}`, {
                        autoAlpha: 0,
                        duration: 0.7,
                        ease: 'power2.out',
                        y: 16,
                    }, 0.58)
                    .to(path, {
                        drawSVG: '100%',
                        duration: 3.6,
                        ease: 'power2.inOut',
                    }, 0.4)
                    .set(marker, { autoAlpha: 1 }, 0.82)
                    .to(marker, {
                        duration: 3.18,
                        ease: 'power2.inOut',
                        motionPath: { ...markerPath, start: 0, end: 1 },
                    }, 0.82);

                return () => splitTitle.revert();
            });

            media.add('(prefers-reduced-motion: reduce)', () => {
                gsap.set(path, { drawSVG: '100%' });
                gsap.set(marker, {
                    autoAlpha: 1,
                    motionPath: {
                        ...markerPath,
                        start: 1,
                        end: 1,
                    },
                });
            });
        }, hero);

        return () => {
            media.revert();
            context.revert();
        };
    }, [subtitle]);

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
        <section ref={heroRef} className={styles.hero}>
            {/* Animated background */}
            <div className={styles.heroBackground} />
            <div className={styles.heroGrid} />
            <svg className={styles.heroMotionPath} viewBox="0 0 120 900" preserveAspectRatio="none" aria-hidden="true">
                <path
                    className={styles.pathGuide}
                    d="M62 -40 C18 55 110 125 55 215 S12 360 70 445 S112 590 52 680 S10 810 78 940"
                />
                <path
                    ref={pathRef}
                    className={styles.pathSignal}
                    d="M62 -40 C18 55 110 125 55 215 S12 360 70 445 S112 590 52 680 S10 810 78 940"
                />
                <g ref={markerRef} className={styles.pathMarker}>
                    <circle className={styles.markerRing} r="12" />
                    <circle className={styles.markerCore} r="4" />
                </g>
            </svg>

            <div className={styles.heroContainer}>
                {/* Left Content */}
                <div className={styles.heroContent}>
                    <h1 className={styles.title} aria-label={`${t('title')}. ${subtitle}`}>
                        <span ref={titleTextRef} className={styles.titleLine} aria-hidden="true">{t('title')}</span>
                        <span className={styles.subtitle} aria-hidden="true">{subtitle}</span>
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
