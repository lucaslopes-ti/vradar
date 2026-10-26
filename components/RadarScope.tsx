'use client';

import { useEffect, useRef, useState } from 'react';
import CueShape, { type CueKind } from './CueShape';
import styles from './RadarScope.module.css';

// The product's own promise, in one picture: every game sound becomes a
// marker on a radar around the player, so a deaf player can read *where*
// it came from. The markers use the same shape + colour pair as the video
// captions in the hero, so the two halves of the page teach the same code.
//
// Only claims the product actually makes are shown here: the kind of sound
// and the direction it came from. No distance, no automatic classification.
//
// The scope points up = in front of the player, down = behind them.
// The angle is an SVG rotation, where 0 is to the right and the turn is
// clockwise, so up is 270 and down is 90.
//
// Each cue is placed where the hero caption says it is:
//   steps    -> "on the left"   -> 180 (left)
//   shot     -> "behind"        -> 90  (down)
//   explosion-> "ahead"         -> 270 (up)
// `labelAnchor` says which side of the marker the text sits on.
const CUES: Array<{
    kind: CueKind;
    angle: number;
    radius: number;
    labelAnchor: 'start' | 'end' | 'middle';
    labelShift: number;
    /** Vertical offset of the label from the marker centre. */
    labelLift: number;
    /** When this cue fires inside the shared timeline, in seconds. */
    delay: number;
    /**
     * How long this cue's own animation runs, in seconds. It covers the
     * travel, the landing ring and the label, and it ends on the landed
     * frame. Delay plus duration is the real end of that cue's movement,
     * so no animation is left running on a still picture.
     */
    duration: number;
}> = [
    { kind: 'steps', angle: 180, radius: 84, labelAnchor: 'end', labelShift: -18, labelLift: 0, delay: 0, duration: 1.1 },
    { kind: 'shot', angle: 90, radius: 62, labelAnchor: 'start', labelShift: 18, labelLift: 0, delay: 1.1, duration: 1.1 },
    { kind: 'explosion', angle: 270, radius: 84, labelAnchor: 'middle', labelShift: 0, labelLift: -30, delay: 2.2, duration: 1.1 },
] as const;

interface RadarScopeProps {
    /** Accessible description of what the scope shows. */
    label: string;
    /** Compass words: front of the player and behind them. */
    front: string;
    back: string;
    /** Short cue names shown next to each marker. */
    cueLabels: Record<CueKind, string>;
}

// Pure SVG + CSS: no JS animation loop, no images, so it never delays LCP
// and it keeps running with the page's motion preferences.
export default function RadarScope({ label, front, back, cueLabels }: RadarScopeProps) {
    const scopeRef = useRef<HTMLDivElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);

    // The sequence starts when the scope reaches the viewport, not when
    // the page loads, so a visitor actually watches it happen. It plays
    // once and then stops on the final picture.
    useEffect(() => {
        const element = scopeRef.current;
        if (!element) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsPlaying(true);
                    observer.unobserve(element);
                }
            },
            { threshold: 0.35 }
        );

        observer.observe(element);

        return () => observer.unobserve(element);
    }, []);

    return (
        <div
            ref={scopeRef}
            className={`${styles.scope} ${isPlaying ? styles.playing : ''}`}
            role="img"
            aria-label={label}
        >
            <svg className={styles.radar} viewBox="0 0 400 400" focusable="false" aria-hidden="true">
                <circle className={styles.ring} cx="200" cy="200" r="188" />
                <circle className={styles.ring} cx="200" cy="200" r="126" />
                <circle className={styles.ring} cx="200" cy="200" r="64" />
                <line className={styles.axis} x1="200" y1="14" x2="200" y2="386" />
                <line className={styles.axis} x1="14" y1="200" x2="386" y2="200" />

                <text className={styles.compass} x="200" y="30" textAnchor="middle">{front}</text>
                <text className={styles.compass} x="200" y="382" textAnchor="middle">{back}</text>

                {/* The player, always in the middle */}
                <path className={styles.player} d="M200 186 L212 214 L200 207 L188 214 Z" />

                {CUES.map((cue) => (
                    <g
                        key={cue.kind}
                        className={`${styles.cue} ${styles[cue.kind]}`}
                        style={{
                            '--cue-radius': `${cue.radius}px`,
                            '--cue-delay': `${cue.delay}s`,
                            '--cue-duration': `${cue.duration}s`,
                        } as React.CSSProperties}
                    >
                        {/* One rotated group holds everything for this
                            direction: the ring that marks the landing
                            spot, the marker itself, and its label. They
                            all share the same origin, so the label always
                            sits next to its own marker. */}
                        <g transform={`rotate(${cue.angle} 200 200)`}>
                            <circle className={styles.pulse} cx={200 + cue.radius} cy="200" r="13" />

                            <g className={styles.marker}>
                                <g transform="translate(188 188)">
                                    <CueShape kind={cue.kind} size={24} />
                                </g>
                            </g>

                            {/* The label is counter-rotated so it always
                                reads horizontally, whatever direction the
                                sound came from. */}
                            <g transform={`rotate(${-cue.angle} ${200 + cue.radius} 200)`}>
                                <text
                                    className={styles.cueLabel}
                                    x={200 + cue.radius + cue.labelShift}
                                    y={200 + cue.labelLift}
                                    textAnchor={cue.labelAnchor}
                                    dominantBaseline={cue.labelLift < 0 ? 'auto' : 'middle'}
                                >
                                    {cueLabels[cue.kind]}
                                </text>
                            </g>
                        </g>
                    </g>
                ))}
            </svg>
        </div>
    );
}
