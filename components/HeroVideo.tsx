'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import CueShape, { type CueKind } from './CueShape';
import styles from './HeroVideo.module.css';

const VIDEO_ID = 'IiwogwG3G6k';
const cueKinds: CueKind[] = ['steps', 'shot', 'explosion'];

// Real product footage instead of an illustration: a lite YouTube facade so
// the iframe (and its ~1MB of JS) only loads when the visitor asks for it.
export default function HeroVideo() {
    const t = useTranslations('hero.video');
    const [isPlaying, setIsPlaying] = useState(false);

    return (
        <div id="demo" className={`${styles.frame} ${isPlaying ? styles.playing : ''}`}>
            {isPlaying ? (
                <iframe
                    className={styles.embed}
                    src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?rel=0&modestbranding=1&autoplay=1&controls=1&cc_load_policy=1&iv_load_policy=3&playsinline=1`}
                    title={t('title')}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                />
            ) : (
                <button
                    type="button"
                    className={styles.facade}
                    onClick={() => setIsPlaying(true)}
                    aria-label={t('play')}
                >
                    <Image
                        src={`https://img.youtube.com/vi/${VIDEO_ID}/maxresdefault.jpg`}
                        alt=""
                        fill
                        priority
                        sizes="(max-width: 1100px) 100vw, 740px"
                        className={styles.poster}
                    />
                    <span className={styles.shade} aria-hidden="true" />

                    {/* No CC badge here. The captions on this video have
                        not been checked in either language, so showing a
                        closed-caption mark would promise something we
                        cannot confirm. The player still asks YouTube for
                        captions with cc_load_policy=1, and if the track
                        exists the viewer gets it. */}
                    <span className={styles.liveBadge} aria-hidden="true">{t('live')}</span>

                    <span className={styles.play} aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M8 5v14l11-7z" />
                        </svg>
                    </span>
                    <span className={styles.playLabel} aria-hidden="true">{t('captionNote')}</span>

                    <span className={styles.captions} aria-hidden="true">
                        {cueKinds.map((kind) => (
                            <span key={kind} className={`${styles.chip} ${styles[kind]}`}>
                                <CueShape kind={kind} size={14} />
                                {t(`chips.${kind}`)}
                            </span>
                        ))}
                    </span>
                </button>
            )}
        </div>
    );
}
