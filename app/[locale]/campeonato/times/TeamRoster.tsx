'use client';

import { useId, useState } from 'react';
import styles from './times.module.css';

export interface PublicPlayer {
    full_name: string;
    valorant_nick: string;
    riot_id: string;
    rank: string;
    role: string;
}

interface Props {
    teamId: number;
    players: PublicPlayer[];
    viewLabel: string;
    hideLabel: string;
    regionLabel: string;
    noPlayersLabel: string;
}

export default function TeamRoster({
    teamId,
    players,
    viewLabel,
    hideLabel,
    regionLabel,
    noPlayersLabel,
}: Props) {
    const [expanded, setExpanded] = useState(false);
    const generatedId = useId();
    const rosterId = `team-roster-${teamId}-${generatedId.replace(/:/g, '')}`;

    return (
        <div className={styles.rosterControl}>
            <button
                type="button"
                className={styles.rosterToggle}
                aria-expanded={expanded}
                aria-controls={rosterId}
                onClick={() => setExpanded(value => !value)}
            >
                <span>{expanded ? hideLabel : viewLabel}</span>
                <span className={styles.rosterToggleIcon} aria-hidden="true">{expanded ? '−' : '+'}</span>
            </button>
            <div
                id={rosterId}
                className={styles.rosterPanel}
                role="region"
                aria-label={regionLabel}
                hidden={!expanded}
            >
                {players.length === 0 ? (
                    <p className={styles.rosterEmpty}>{noPlayersLabel}</p>
                ) : (
                    <ul className={styles.rosterList}>
                        {players.map((player, index) => (
                            <li key={`${player.riot_id}-${index}`} className={styles.rosterPlayer}>
                                <strong className={styles.rosterPlayerName}>{player.full_name}</strong>
                                <span className={styles.rosterPlayerMeta}>
                                    {[player.valorant_nick, player.riot_id, player.rank].filter(Boolean).join(' · ')}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}
