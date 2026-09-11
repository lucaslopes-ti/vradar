import styles from './MatchTable.module.css';

interface MatchTableStrings {
    groupsTitle: string;
    groupLabel: string;
    matchesTitle: string;
    saturdayLabel: string;
    groupStageLabel: string;
    matchLabel: string;
    formatNote: string;
    sundayLabel: string;
    finalsTitle: string;
    semiLabel: string;
    thirdPlaceLabel: string;
    grandFinalLabel: string;
    technicalBreakLabel: string;
    pickBanNote: string;
    grandFinalPrepNote: string;
    fifteenMinutes: string;
    md1: string;
    md3: string;
    firstPlace: string;
    secondPlace: string;
    winner: string;
    loser: string;
    goesToFinal: string;
    definesThird: string;
}

interface Props {
    strings: MatchTableStrings;
}

const groups = [
    { name: 'A', teams: ['Eixo 61', 'Nocturne NTC', 'Octopus'] },
    { name: 'B', teams: ['Mãos de Aço', 'TyrannoClan', 'Z7'] },
];

const matches = [
    ['17h00', 'A', 'Octopus', 'Nocturne NTC'],
    ['17h45', 'B', 'Z7', 'Mãos de Aço'],
    ['18h30', 'A', 'Nocturne NTC', 'Eixo 61'],
    ['19h35', 'B', 'Mãos de Aço', 'TyrannoClan'],
    ['20h20', 'A', 'Octopus', 'Eixo 61'],
    ['21h05', 'B', 'Z7', 'TyrannoClan'],
] as const;

export default function MatchTable({ strings }: Props) {
    const semiMatches = [
        {
            title: `${strings.semiLabel} 1`,
            time: '17h00',
            format: strings.md1,
            teamA: `${strings.firstPlace} ${strings.groupLabel} A`,
            teamB: `${strings.secondPlace} ${strings.groupLabel} B`,
            note: strings.goesToFinal,
        },
        {
            title: `${strings.semiLabel} 2`,
            time: '17h45',
            format: strings.md1,
            teamA: `${strings.firstPlace} ${strings.groupLabel} B`,
            teamB: `${strings.secondPlace} ${strings.groupLabel} A`,
            note: strings.goesToFinal,
        },
    ];

    return (
        <div className={styles.wrapper}>
            <div className={styles.groupsSection}>
                <div className={styles.sectionHeading}>
                    <span className={styles.kicker}>01</span>
                    <h3>{strings.groupsTitle}</h3>
                </div>
                <div className={styles.groupsGrid}>
                    {groups.map((group) => (
                        <section key={group.name} className={styles.groupCard} aria-labelledby={`group-${group.name}`}>
                            <div className={styles.groupName}>
                                <span>{strings.groupLabel}</span>
                                <strong id={`group-${group.name}`}>{group.name}</strong>
                            </div>
                            <ul className={styles.teamList}>
                                {group.teams.map((team) => <li key={team}>{team}</li>)}
                            </ul>
                        </section>
                    ))}
                </div>
            </div>

            <div className={styles.scheduleSection}>
                <div className={styles.sectionHeading}>
                    <span className={styles.kicker}>02</span>
                    <div>
                        <h3>{strings.matchesTitle}</h3>
                        <p>{strings.saturdayLabel} <span>·</span> {strings.groupStageLabel}</p>
                    </div>
                </div>
                <ol className={styles.matchList}>
                    {matches.map(([time, group, teamA, teamB], index) => (
                        <li key={`${time}-${teamA}`} className={styles.matchRow}>
                            <div className={styles.matchContext}>
                                <span className={styles.matchNumber}>{String(index + 1).padStart(2, '0')}</span>
                                <time className={styles.matchTime}>{time}</time>
                                <span className={styles.matchGroup}>{strings.groupLabel} {group}</span>
                            </div>
                            <div className={styles.matchTeams} aria-label={`${teamA} ${strings.matchLabel} ${teamB}`}>
                                <span className={styles.team}>{teamA}</span>
                                <span className={styles.vs} aria-hidden="true">×</span>
                                <span className={styles.team}>{teamB}</span>
                            </div>
                        </li>
                    ))}
                </ol>
            </div>

            <p className={styles.legend}>{strings.formatNote}</p>

            <div className={styles.finalsSection}>
                <div className={styles.sectionHeading}>
                    <span className={styles.kicker}>03</span>
                    <div>
                        <h3>{strings.finalsTitle}</h3>
                        <p>{strings.sundayLabel}</p>
                    </div>
                </div>

                <div className={styles.bracketColumns}>
                    <section className={styles.bracketRound} aria-labelledby="semifinals-round-title">
                        <h4 id="semifinals-round-title" className={styles.roundTitle}>
                            {strings.semiLabel} 1 · {strings.semiLabel} 2
                        </h4>
                        <ol className={styles.roundMatches} aria-label={strings.finalsTitle}>
                            {semiMatches.map((match) => (
                                <li key={match.title} className={styles.finalCard}>
                                    <div className={styles.finalMeta}>
                                        <strong>{match.title}</strong>
                                        <span>{match.time} · {match.format}</span>
                                    </div>
                                    <div className={styles.finalTeams}>
                                        <span>{match.teamA}</span>
                                        <span className={styles.vs} aria-label={strings.matchLabel}>×</span>
                                        <span>{match.teamB}</span>
                                    </div>
                                    <p className={styles.finalNote}>{match.note}</p>
                                </li>
                            ))}
                        </ol>
                    </section>

                    <div className={styles.connectorColumn} aria-hidden="true">
                        <span className={styles.roundTitle}>&nbsp;</span>
                        <svg className={styles.bracketConnector} viewBox="-24 0 148 100" preserveAspectRatio="none">
                            <defs>
                                <marker id="bracket-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                                    <path d="M0,0 L6,3 L0,6 Z" />
                                </marker>
                            </defs>
                            <path className={styles.loserFlow} d="M-40 25 H38 C48 25 48 12 58 12 H148" markerEnd="url(#bracket-arrow)" />
                            <path className={styles.loserFlow} d="M-40 75 H38 C48 75 48 12 58 12 H148" markerEnd="url(#bracket-arrow)" />
                            <path className={styles.winnerFlow} d="M-40 25 H34 C44 25 44 88 58 88 H148" markerEnd="url(#bracket-arrow)" />
                            <path className={styles.winnerFlow} d="M-40 75 H148" markerEnd="url(#bracket-arrow)" />
                        </svg>
                    </div>

                    <section className={styles.bracketRound} aria-labelledby="decisions-round-title">
                        <h4 id="decisions-round-title" className={styles.roundTitle}>
                            {strings.thirdPlaceLabel} · {strings.grandFinalLabel}
                        </h4>
                        <ol className={`${styles.roundMatches} ${styles.decisions}`}>
                            <li className={styles.finalCard}>
                                <div className={styles.finalMeta}>
                                    <strong>{strings.thirdPlaceLabel}</strong>
                                    <span>18h45 · {strings.md3}</span>
                                </div>
                                <div className={styles.finalTeams}>
                                    <span>{strings.loser} {strings.semiLabel} 1</span>
                                    <span className={styles.vs} aria-label={strings.matchLabel}>×</span>
                                    <span>{strings.loser} {strings.semiLabel} 2</span>
                                </div>
                                <p className={styles.finalNote}>{strings.definesThird}</p>
                            </li>
                            <li className={`${styles.finalCard} ${styles.grandFinal}`}>
                                <div className={styles.finalMeta}>
                                    <strong>{strings.grandFinalLabel}</strong>
                                    <span>21h00 · {strings.md3}</span>
                                </div>
                                <div className={styles.finalTeams}>
                                    <span>{strings.winner} {strings.semiLabel} 1</span>
                                    <span className={styles.vs} aria-label={strings.matchLabel}>×</span>
                                    <span>{strings.winner} {strings.semiLabel} 2</span>
                                </div>
                            </li>
                        </ol>
                    </section>
                </div>
            </div>
        </div>
    );
}
