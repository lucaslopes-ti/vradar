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

interface BracketMatchData {
    title: string;
    time: string;
    format: string;
    teamA: string;
    teamB: string;
    note?: string;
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

function BracketMatch({
    match,
    strings,
    grand = false,
}: {
    match: BracketMatchData;
    strings: MatchTableStrings;
    grand?: boolean;
}) {
    return (
        <article className={`${styles.bracketCard}${grand ? ` ${styles.grandFinal}` : ''}`}>
            <header className={styles.cardHeader}>
                <strong className={styles.cardName}>{match.title}</strong>
                <span className={styles.cardTime}>{match.time} · {match.format}</span>
            </header>
            <div
                className={styles.cardTeams}
                aria-label={`${match.teamA} ${strings.matchLabel} ${match.teamB}`}
            >
                <span className={styles.cardTeam}>{match.teamA}</span>
                <span className={styles.cardVs} aria-hidden="true">×</span>
                <span className={styles.cardTeam}>{match.teamB}</span>
            </div>
            {match.note ? <p className={styles.cardNote}>{match.note}</p> : null}
        </article>
    );
}

export default function MatchTable({ strings }: Props) {
    const semiMatches: BracketMatchData[] = [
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

    const grandFinal: BracketMatchData = {
        title: strings.grandFinalLabel,
        time: '21h00',
        format: strings.md3,
        teamA: `${strings.winner} ${strings.semiLabel} 1`,
        teamB: `${strings.winner} ${strings.semiLabel} 2`,
    };

    const thirdPlace: BracketMatchData = {
        title: strings.thirdPlaceLabel,
        time: '18h45',
        format: strings.md3,
        teamA: `${strings.loser} ${strings.semiLabel} 1`,
        teamB: `${strings.loser} ${strings.semiLabel} 2`,
        note: strings.definesThird,
    };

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

                <div className={styles.bracketViewport} tabIndex={0} role="region" aria-label={strings.finalsTitle}>
                    <div className={styles.bracket}>
                        <section className={styles.semisPhase} aria-labelledby="semifinals-round-title">
                            <h4 id="semifinals-round-title" className={styles.roundTitle}>
                                {strings.semiLabel} 1 · {strings.semiLabel} 2
                            </h4>
                            <ul className={`${styles.bracketList} ${styles.semifinalList}`} aria-label={strings.finalsTitle}>
                                {semiMatches.map((match) => (
                                    <li key={match.title} className={styles.bracketSlot}>
                                        <BracketMatch match={match} strings={strings} />
                                    </li>
                                ))}
                            </ul>
                        </section>

                        <div className={styles.bracketLanes} aria-hidden="true" />

                        <section className={styles.finalsPhase} aria-labelledby="finals-round-title">
                            <h4 id="finals-round-title" className={styles.roundTitle}>
                                {strings.grandFinalLabel} · {strings.thirdPlaceLabel}
                            </h4>
                            <ul className={`${styles.bracketList} ${styles.finalList}`}>
                                <li className={styles.bracketSlot}>
                                    <BracketMatch match={grandFinal} strings={strings} grand />
                                </li>
                            </ul>
                            <ul className={styles.bracketList}>
                                <li className={styles.bracketSlot}>
                                    <BracketMatch match={thirdPlace} strings={strings} />
                                </li>
                            </ul>
                        </section>
                    </div>
                </div>
            </div>
        </div>
    );
}
