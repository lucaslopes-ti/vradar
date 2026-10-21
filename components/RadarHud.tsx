import { useTranslations } from 'next-intl';
import CueShape, { type CueKind } from './CueShape';
import styles from './RadarHud.module.css';

const cues: Array<{ kind: CueKind; x: number; y: number; labelX: number; labelY: number; anchor: 'start' | 'end' }> = [
    { kind: 'steps', x: 96, y: 176, labelX: 96, labelY: 150, anchor: 'start' },
    { kind: 'shot', x: 298, y: 292, labelX: 298, labelY: 330, anchor: 'end' },
    { kind: 'explosion', x: 262, y: 92, labelX: 262, labelY: 58, anchor: 'end' },
];

// Pure SVG + CSS animation: no JS, no images, so it never delays LCP.
export default function RadarHud() {
    const t = useTranslations('hero.radar');

    return (
        <figure className={styles.panel}>
            <div className={styles.topbar} aria-hidden="true">
                <span className={styles.live}>
                    <span className={styles.liveDot} />
                    {t('live')}
                </span>
                <span className={styles.mode}>{t('mode')}</span>
            </div>

            <div className={styles.radarWrap} aria-hidden="true">
                <div className={styles.sweep} />
                <svg className={styles.radar} viewBox="0 0 400 400" focusable="false">
                    <circle className={styles.ring} cx="200" cy="200" r="190" />
                    <circle className={styles.ring} cx="200" cy="200" r="130" />
                    <circle className={styles.ring} cx="200" cy="200" r="70" />
                    <line className={styles.axis} x1="200" y1="10" x2="200" y2="390" />
                    <line className={styles.axis} x1="10" y1="200" x2="390" y2="200" />
                    <text className={styles.compass} x="200" y="30" textAnchor="middle">{t('front')}</text>
                    <text className={styles.compass} x="200" y="382" textAnchor="middle">{t('back')}</text>

                    {/* You */}
                    <path className={styles.player} d="M200 186 L211 212 L200 206 L189 212 Z" />

                    {cues.map((cue, index) => (
                        <g key={cue.kind} className={`${styles.cue} ${styles[cue.kind]}`} style={{ animationDelay: `${index * 2}s` }}>
                            <circle className={styles.pulse} cx={cue.x} cy={cue.y} r="14" style={{ animationDelay: `${index * 2}s` }} />
                            <g transform={`translate(${cue.x - 12} ${cue.y - 12})`}>
                                <CueShape kind={cue.kind} size={24} />
                            </g>
                            <text className={styles.cueLabel} x={cue.labelX} y={cue.labelY} textAnchor={cue.anchor}>
                                {t(`cues.${cue.kind}.short`)}
                            </text>
                        </g>
                    ))}
                </svg>
            </div>

            <figcaption className={styles.feed}>
                <span className={styles.feedTitle}>{t('feedTitle')}</span>
                <ul className={styles.feedList}>
                    {cues.map((cue, index) => (
                        <li key={cue.kind} className={`${styles.feedItem} ${styles[cue.kind]}`} style={{ animationDelay: `${index * 2}s` }}>
                            <CueShape kind={cue.kind} size={14} />
                            <span className={styles.feedKind}>{t(`cues.${cue.kind}.name`)}</span>
                            <span className={styles.feedDetail}>{t(`cues.${cue.kind}.detail`)}</span>
                        </li>
                    ))}
                </ul>
            </figcaption>
        </figure>
    );
}
