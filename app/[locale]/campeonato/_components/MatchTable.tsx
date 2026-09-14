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

/** A knockout fixture. Completed matches carry a final score; pending ones do not. */
interface BracketMatchData {
    title: string;
    time: string;
    format: string;
    teamA: string;
    teamB: string;
    scoreA?: number;
    scoreB?: number;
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
    /** Roster/seed order; only a stable rendering fallback, never a claimed tiebreaker. */
    order: number;
    played: number;
    wins: number;
    losses: number;
    points: number;
    roundsWon: number;
    roundsLost: number;
    roundDiff: number;
}

/** Officially confirmed teams. "Nectune NTC" is the visible name of the former "Nocturne NTC". */
const groups: GroupDefinition[] = [
    { name: 'A', teams: ['Eixo 61', 'Nectune NTC', 'Octopus'] },
    { name: 'B', teams: ['Mãos de Aço', 'TyrannoClan', 'Z7'] },
];

/** Group stage schedule. Every fixture has a confirmed result except the 21h05 Z7 × TyrannoClan game. */
const matches: GroupMatch[] = [
    { time: '17h00', group: 'A', teamA: 'Octopus', teamB: 'Nectune NTC', scoreA: 12, scoreB: 14 },
    { time: '17h45', group: 'B', teamA: 'Z7', teamB: 'Mãos de Aço', scoreA: 13, scoreB: 10 },
    { time: '18h30', group: 'A', teamA: 'Nectune NTC', teamB: 'Eixo 61', scoreA: 10, scoreB: 13 },
    { time: '19h35', group: 'B', teamA: 'Mãos de Aço', teamB: 'TyrannoClan', scoreA: 13, scoreB: 7 },
    { time: '20h20', group: 'A', teamA: 'Octopus', teamB: 'Eixo 61', scoreA: 13, scoreB: 7 },
    { time: '21h05', group: 'B', teamA: 'Z7', teamB: 'TyrannoClan', scoreA: 12, scoreB: 3 },
];

const POINTS_PER_WIN = 3;
const QUALIFYING_SPOTS = 2;

function hasScore(match: GroupMatch): match is GroupMatch & { scoreA: number; scoreB: number } {
    return typeof match.scoreA === 'number' && typeof match.scoreB === 'number';
}

/**
 * Derives each team's results from the completed matches: wins/losses/points
 * (3 per win, 0 per loss) plus rounds won, rounds lost and round differential
 * (rounds won − rounds lost).
 *
 * Ranking: points (desc) → round differential (desc) → rounds won (desc).
 * When teams remain fully tied the component does not claim to resolve it:
 * the official final fallback is a draw (sorteio), and `order` is only a
 * deterministic fallback so the rendering stays stable between requests.
 */
function computeStandings(teams: string[], groupMatches: GroupMatch[]): StandingRow[] {
    const table = new Map<string, StandingRow>(
        teams.map((team, order) => [
            team,
            {
                team,
                order,
                played: 0,
                wins: 0,
                losses: 0,
                points: 0,
                roundsWon: 0,
                roundsLost: 0,
                roundDiff: 0,
            },
        ])
    );

    for (const match of groupMatches) {
        if (!hasScore(match)) continue;
        const teamA = table.get(match.teamA);
        const teamB = table.get(match.teamB);
        if (!teamA || !teamB) continue;

        teamA.played += 1;
        teamB.played += 1;

        teamA.roundsWon += match.scoreA;
        teamA.roundsLost += match.scoreB;
        teamB.roundsWon += match.scoreB;
        teamB.roundsLost += match.scoreA;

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

    for (const row of table.values()) {
        row.roundDiff = row.roundsWon - row.roundsLost;
    }

    return [...table.values()].sort(
        (a, b) =>
            b.points - a.points ||
            b.roundDiff - a.roundDiff ||
            b.roundsWon - a.roundsWon ||
            a.order - b.order
    );
}

/** Signed display so positive/negative round differentials read at a glance. */
function formatRoundDiff(diff: number): string {
    return diff > 0 ? `+${diff}` : String(diff);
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
    const scoreA = match.scoreA;
    const scoreB = match.scoreB;
    const scored = typeof scoreA === 'number' && typeof scoreB === 'number';
    const aWon = scored && scoreA > scoreB;
    const bWon = scored && scoreB > scoreA;
    const winner = aWon ? match.teamA : match.teamB;
    const description = scored
        ? `${match.teamA} ${scoreA} – ${scoreB} ${match.teamB}. ${strings.winner}: ${winner}`
        : `${match.teamA} ${strings.matchLabel} ${match.teamB}`;

    return (
        <article className={`${styles.bracketCard}${grand ? ` ${styles.grandFinal}` : ''}`}>
            <header className={styles.cardHeader}>
                <strong className={styles.cardName}>{match.title}</strong>
                <span className={styles.cardTime}>{match.time} · {match.format}</span>
            </header>
            <div className={styles.cardTeams} aria-label={description}>
                <span className={styles.cardTeam}>
                    {match.teamA}
                    {aWon ? <span className={styles.winMark} aria-hidden="true">✓</span> : null}
                </span>
                {scored ? (
                    <span className={styles.cardVs} aria-hidden="true">
                        <span className={`${styles.score} ${styles.scoreDone}`}>
                            <span className={aWon ? styles.scoreWin : styles.scoreLose}>{scoreA}</span>
                            <span className={styles.scoreDash}>–</span>
                            <span className={bWon ? styles.scoreWin : styles.scoreLose}>{scoreB}</span>
                        </span>
                    </span>
                ) : (
                    <span className={styles.cardVs} aria-hidden="true">×</span>
                )}
                <span className={styles.cardTeam}>
                    {match.teamB}
                    {bWon ? <span className={styles.winMark} aria-hidden="true">✓</span> : null}
                </span>
            </div>
            {match.note ? <p className={styles.cardNote}>{match.note}</p> : null}
            {scored ? (
                <p className={styles.cardNote}>{strings.winner}: {winner}</p>
            ) : null}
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
            roundsWon: 'RV',
            roundsWonFull: 'Rounds vencidos',
            roundDiff: 'SD',
            roundDiffFull: 'Saldo de rounds',
            qualified: strings.qualifiedLabel ?? 'Classificado',
            qualifyNote: 'Os dois primeiros de cada grupo avançam para a semifinal',
            tiebreakNote: 'Desempate: saldo de rounds, depois rounds vencidos. Persistindo o empate, a vaga é definida por sorteio.',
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
            roundsWon: 'RW',
            roundsWonFull: 'Rounds won',
            roundDiff: 'RD',
            roundDiffFull: 'Round differential',
            qualified: strings.qualifiedLabel ?? 'Qualified',
            qualifyNote: 'The top two teams in each group advance to the semifinal',
            tiebreakNote: 'Tiebreakers: round differential, then rounds won. If still tied, the spot is decided by a draw (sorteio).',
        };

    const standings = groups.map((group) => ({
        name: group.name,
        rows: computeStandings(
            group.teams,
            matches.filter((match) => match.group === group.name)
        ),
    }));

    // Confirmed qualifiers are read straight from the computed table so the
    // bracket can never drift from the standings. Both groups are now complete,
    // so each semifinal slot resolves to a real team.
    const qualifiersFor = (name: GroupName) =>
        standings.find((group) => group.name === name)?.rows ?? [];
    const groupA = qualifiersFor('A');
    const groupB = qualifiersFor('B');

    const semiMatches: BracketMatchData[] = [
        {
            title: `${strings.semiLabel} 1`,
            time: '17h00',
            format: strings.md1,
            // 1st Group A vs 2nd Group B
            teamA: groupA[0]?.team ?? `${strings.firstPlace} ${strings.groupLabel} A`,
            teamB: groupB[1]?.team ?? `${strings.secondPlace} ${strings.groupLabel} B`,
            note: strings.goesToFinal,
        },
        {
            title: `${strings.semiLabel} 2`,
            time: '17h45',
            format: strings.md1,
            // 1st Group B vs 2nd Group A
            teamA: groupB[0]?.team ?? `${strings.firstPlace} ${strings.groupLabel} B`,
            teamB: groupA[1]?.team ?? `${strings.secondPlace} ${strings.groupLabel} A`,
            note: strings.goesToFinal,
        },
    ];

    const grandFinal: BracketMatchData = {
        title: strings.grandFinalLabel,
        time: '21h00',
        format: strings.md3,
        teamA: 'Mãos de Aço',
        teamB: 'Z7',
        scoreA: 0,
        scoreB: 2,
    };

    const thirdPlace: BracketMatchData = {
        title: strings.thirdPlaceLabel,
        time: '18h45',
        format: strings.md3,
        teamA: 'Octopus',
        teamB: 'Nectune NTC',
        scoreA: 2,
        scoreB: 0,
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
                                        <th scope="col" className={styles.statHead}>
                                            <span className={styles.srOnly}>{labels.roundsWonFull}</span>
                                            <span aria-hidden="true">{labels.roundsWon}</span>
                                        </th>
                                        <th scope="col" className={styles.statHead}>
                                            <span className={styles.srOnly}>{labels.roundDiffFull}</span>
                                            <span aria-hidden="true">{labels.roundDiff}</span>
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
                                                <td className={`${styles.statCell} ${styles.roundsWonCell}`}>
                                                    {row.roundsWon}
                                                </td>
                                                <td className={`${styles.statCell} ${styles.diffCell}`}>
                                                    {formatRoundDiff(row.roundDiff)}
                                                </td>
                                                <td className={styles.pointsCell}>{row.points}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </section>
                    ))}
                </div>
                <div className={styles.standingsNotes}>
                    <p className={styles.qualifierNote}>
                        <span aria-hidden="true">→</span> {labels.qualifyNote}
                    </p>
                    <p className={styles.qualifierNote}>
                        <span aria-hidden="true">↔</span> {labels.tiebreakNote}
                    </p>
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
                    {matches.map((match, index) => {
                        const scored = hasScore(match);
                        const aWon = scored && match.scoreA > match.scoreB;
                        const bWon = scored && match.scoreB > match.scoreA;
                        const description = scored
                            ? `${match.teamA} ${match.scoreA} – ${match.scoreB} ${match.teamB}${aWon || bWon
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
