'use client';

import { useTranslations } from 'next-intl';
import { useScrollAnimation } from './useScrollAnimation';
import RadarScope from './RadarScope';
import styles from './Features.module.css';

// Each icon carries its own small loop so the benefit reads without the
// caption: a flashing bolt (no delay), moving sliders (adjustable), a
// floating feather (light on the PC) and a typing bubble (text support).
const featureIcons = {
    realtime: (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path className="fx-bolt" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill="currentColor" fillOpacity="0.25" />
        </svg>
    ),
    customization: (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 6h16M4 12h16M4 18h16" strokeOpacity="0.45" />
            <circle className="fx-knob1" cx="8" cy="6" r="2.2" fill="currentColor" />
            <circle className="fx-knob2" cx="16" cy="12" r="2.2" fill="currentColor" />
            <circle className="fx-knob3" cx="11" cy="18" r="2.2" fill="currentColor" />
        </svg>
    ),
    lightweight: (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <g className="fx-float">
                <path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" />
                <path d="M16 8 2 22M17.5 15H9" />
            </g>
        </svg>
    ),
    support: (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <circle className="fx-dot1" cx="8" cy="10" r="1.3" fill="currentColor" stroke="none" />
            <circle className="fx-dot2" cx="12" cy="10" r="1.3" fill="currentColor" stroke="none" />
            <circle className="fx-dot3" cx="16" cy="10" r="1.3" fill="currentColor" stroke="none" />
        </svg>
    ),
};

const featureKeys = ['realtime', 'customization', 'lightweight', 'support'] as const;

// The hero captions read "<sound> <direction>" in both languages, so the
// scope can reuse the very same words instead of writing new copy: the
// first word names the marker, the last word names the compass point.
const firstWord = (phrase: string) => phrase.trim().split(/\s+/)[0] ?? phrase;
const lastWord = (phrase: string) => {
    const words = phrase.trim().split(/\s+/);
    return words[words.length - 1] ?? phrase;
};

export default function Features() {
    const t = useTranslations('features');
    const tHero = useTranslations('hero.video');
    const [sectionRef, isVisible] = useScrollAnimation<HTMLElement>({ threshold: 0.1 });

    return (
        <section
            id="features"
            ref={sectionRef}
            data-home-section
            className={`${styles.features} ${isVisible ? styles.visible : ''}`}
        >
            <div className={styles.featuresInner}>
                <h2 className={styles.title} data-home-reveal="header">{t('title')}</h2>

                {/* The scope explains the product: a sound starts at the
                    player and travels out to where it came from. Same
                    shapes and colours as the hero captions, so the two
                    halves of the page teach the same code.

                    The chip text already reads "<sound> <direction>".
                    The scope reuses those same words: the first word
                    labels the marker, the last word names the compass
                    point. Nothing new is written here. */}
                <div className={styles.scopeWrap} data-home-reveal="item">
                    <RadarScope
                        /* The scope is one image for a screen reader, so
                           the label has to carry the whole idea: the
                           player is in the middle and each sound shows
                           up at the side it came from. */
                        label={[
                            t('title'),
                            tHero('chips.steps'),
                            tHero('chips.shot'),
                            tHero('chips.explosion'),
                        ].join('. ')}
                        front={lastWord(tHero('chips.explosion'))}
                        back={lastWord(tHero('chips.shot'))}
                        cueLabels={{
                            steps: firstWord(tHero('chips.steps')),
                            shot: firstWord(tHero('chips.shot')),
                            explosion: firstWord(tHero('chips.explosion')),
                        }}
                    />
                </div>

                <ul className={styles.grid}>
                    {featureKeys.map((key) => (
                        <li key={key} data-home-reveal="item" className={styles.card}>
                            <span className={styles.icon}>{featureIcons[key]}</span>
                            <h3 className={styles.cardTitle}>{t(`items.${key}.title`)}</h3>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
