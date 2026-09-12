import { getLocale } from 'next-intl/server';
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
    /** Optional overrides; when omitted the component derives them from the active locale. */
    pointsLabel?: string;
    qualifiedLabel?: string;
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

type GroupName = 'A' | 'B';

interface GroupDefinition {
    name: GroupName;
    teams: string[];
}

/** A group-stage fixture. Played matches carry a score; pending ones do not. */
interface GroupMatch {
    time: string;
    group: GroupName;
    teamA: string;
    teamB: string;
    scoreA?: number;
    scoreB?: number;
}

interface StandingRow {
    team: string;
    played: number;
    wins: number;
    losses: number;
    points: number;
}

/** Officially confirmed teams. "Nectune NTC" is the visible name of the former "Nocturne NTC". */
const groups: GroupDefinition[] = [
    { name: 'A', teams: ['Eixo 61', 'Nectune NTC', 'Octopus'] },
    { name: 'B', teams: ['Mãos de Aço', 'TyrannoClan', 'Z7'] },
];

/** Group stage schedule. Only the first game has a confirmed result so far. */
const matches: GroupMatch[] = [
    { time: '17h00', group: 'A', teamA: 'Octopus', teamB: 'Nectune NTC', scoreA: 12, scoreB: 14 },
    { time: '17h45', group: 'B', teamA: 'Z7', teamB: 'Mãos de Aço', scoreA: 13, scoreB: 10 },
    { time: '18h30', group: 'A', teamA: 'Nectune NTC', teamB: 'Eixo 61', scoreA: 10, scoreB: 13 },
    { time: '19h35', group: 'B', teamA: 'Mãos de Aço', teamB: 'TyrannoClan', scoreA: 13, scoreB: 7 },
    { time: '20h20', group: 'A', teamA: 'Octopus', teamB: 'Eixo 61' },
    { time: '21h05', group: 'B', teamA: 'Z7', teamB: 'TyrannoClan' },
];

const POINTS_PER_WIN = 3;
const QUALIFYING_SPOTS = 2;

function hasScore(match: GroupMatch): match is GroupMatch & { scoreA: number; scoreB: number } {
    return typeof match.scoreA === 'number' && typeof match.scoreB === 'number';
}

/** Derives wins/losses/points (3 per win, 0 per loss) from the played matches. */
function computeStandings(teams: string[], groupMatches: GroupMatch[]): StandingRow[] {
    const table = new Map<string, StandingRow>(
        teams.map((team) => [team, { team, played: 0, wins: 0, losses: 0, points: 0 }])
    );

    for (const match of groupMatches) {
        if (!hasScore(match)) continue;
        const teamA = table.get(match.teamA);
        const teamB = table.get(match.teamB);
        if (!teamA || !teamB) continue;

        teamA.played += 1;
        teamB.played += 1;

        if (match.scoreA > match.scoreB) {
            teamA.wins += 1;
            teamA.points += POINTS_PER_WIN;
            teamB.losses += 1;
        } else if (match.scoreB > match.scoreA) {
            teamB.wins += 1;
            teamB.points += POINTS_PER_WIN;
            teamA.losses += 1;
        }
    }

    return [...table.values()].sort(
        (a, b) =>
            b.points - a.points ||
            b.wins - a.wins ||
            a.losses - b.losses ||
            (a.team < b.team ? -1 : a.team > b.team ? 1 : 0)
    );
}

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

export default async function MatchTable({ strings }: Props) {
    const locale = await getLocale();
    const isPt = locale.toLowerCase().startsWith('pt');

    const labels = isPt
        ? {
              position: 'Posição',
              team: 'Equipe',
              played: 'J',
              playedFull: 'Jogos',
              wins: 'V',
              winsFull: 'Vitórias',
              losses: 'D',
              lossesFull: 'Derrotas',
              points: strings.pointsLabel ?? 'Pontos',
              qualified: strings.qualifiedLabel ?? 'Classificado',
              qualifyNote: 'Os dois primeiros de cada grupo avançam para a semifinal',
          }
        : {
              position: 'Position',
              team: 'Team',
              played: 'P',
              playedFull: 'Games',
              wins: 'W',
              winsFull: 'Wins',
              losses: 'L',
              lossesFull: 'Losses',
              points: strings.pointsLabel ?? 'Points',
              qualified: strings.qualifiedLabel ?? 'Qualified',
              qualifyNote: 'The top two teams in each group advance to the semifinal',
          };

    const standings = groups.map((group) => ({
        name: group.name,
        rows: computeStandings(
            group.teams,
            matches.filter((match) => match.group === group.name)
        ),
    }));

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
                    {standings.map((group) => (
                        <section key={group.name} className={styles.groupCard} aria-labelledby={`group-${group.name}`}>
                            <div className={styles.groupName}>
                                <span>{strings.groupLabel}</span>
                                <strong id={`group-${group.name}`}>{group.name}</strong>
                            </div>
                            <table className={styles.standings}>
                                <caption className={styles.srOnly}>{`${strings.groupLabel} ${group.name}`}</caption>
                                <thead>
                                    <tr>
                                        <th scope="col" className={styles.posHead}>
                                            <span className={styles.srOnly}>{labels.position}</span>
                                            <span aria-hidden="true">#</span>
                                        </th>
                                        <th scope="col" className={styles.teamHead}>{labels.team}</th>
                                        <th scope="col" className={styles.statHead}>
                                            <span className={styles.srOnly}>{labels.playedFull}</span>
                                            <span aria-hidden="true">{labels.played}</span>
                                        </th>
                                        <th scope="col" className={styles.statHead}>
                                            <span className={styles.srOnly}>{labels.winsFull}</span>
                                            <span aria-hidden="true">{labels.wins}</span>
                                        </th>
                                        <th scope="col" className={styles.statHead}>
                                            <span className={styles.srOnly}>{labels.lossesFull}</span>
                                            <span aria-hidden="true">{labels.losses}</span>
                                        </th>
                                        <th scope="col" className={styles.statHead}>{labels.points}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {group.rows.map((row, index) => {
                                        const qualified = index < QUALIFYING_SPOTS;
                                        return (
                                            <tr
                                                key={row.team}
                                                className={qualified ? styles.qualifiedRow : undefined}
                                            >
                                                <td className={styles.posCell}>
                                                    <span className={styles.posNumber}>{index + 1}</span>
                                                </td>
                                                <th scope="row" className={styles.teamCell}>
                                                    {row.team}
                                                    {qualified ? (
                                                        <span className={styles.qualifiedBadge}>
                                                            <span className={styles.qualifiedText}>{labels.qualified}</span>
                                                        </span>
                                                    ) : null}
                                                </th>
                                                <td className={styles.statCell}>{row.played}</td>
                                                <td className={styles.statCell}>{row.wins}</td>
                                                <td className={styles.statCell}>{row.losses}</td>
                                                <td className={styles.pointsCell}>{row.points}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </section>
                    ))}
                </div>
                <p className={styles.qualifierNote}>
                    <span aria-hidden="true">→</span> {labels.qualifyNote}
                </p>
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
                    {matches.map((match, index) => {
                        const scored = hasScore(match);
                        const aWon = scored && match.scoreA > match.scoreB;
                        const bWon = scored && match.scoreB > match.scoreA;
                        const description = scored
                            ? `${match.teamA} ${match.scoreA} – ${match.scoreB} ${match.teamB}${
                                  aWon || bWon
                                      ? `. ${strings.winner}: ${aWon ? match.teamA : match.teamB}`
                                      : ''
                              }`
                            : `${match.teamA} ${strings.matchLabel} ${match.teamB}`;

                        return (
                            <li
                                key={`${match.time}-${match.teamA}`}
                                className={`${styles.matchRow}${scored ? ` ${styles.matchDone}` : ''}`}
                            >
                                <div className={styles.matchContext}>
                                    <span className={styles.matchNumber}>{String(index + 1).padStart(2, '0')}</span>
                                    <time className={styles.matchTime}>{match.time}</time>
                                    <span className={styles.matchGroup}>{strings.groupLabel} {match.group}</span>
                                </div>
                                <span className={styles.srOnly}>{description}</span>
                                <div className={styles.matchTeams} aria-hidden="true">
                                    <span className={`${styles.team} ${styles.teamA}${aWon ? ` ${styles.winner}` : ''}`}>
                                        {aWon ? <span className={styles.winMark}>✓</span> : null}
                                        {match.teamA}
                                    </span>
                                    {scored ? (
                                        <span className={`${styles.score}${styles.scoreDone}`}>
                                            <span className={aWon ? styles.scoreWin : styles.scoreLose}>{match.scoreA}</span>
                                            <span className={styles.scoreDash}>–</span>
                                            <span className={bWon ? styles.scoreWin : styles.scoreLose}>{match.scoreB}</span>
                                        </span>
                                    ) : (
                                        <span className={styles.vs}>×</span>
                                    )}
                                    <span className={`${styles.team} ${styles.teamB}${bWon ? ` ${styles.winner}` : ''}`}>
                                        {match.teamB}
                                        {bWon ? <span className={styles.winMark}>✓</span> : null}
                                    </span>
                                </div>
                            </li>
                        );
                    })}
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
