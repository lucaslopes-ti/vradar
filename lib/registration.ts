// Shared registration-completeness rules for championship rosters.
// Used by admin flows (approval gate, admin list summaries) so the definition
// of a "complete" registration never drifts between call sites.

export interface PlayerRegistrationShape {
    role?: unknown;
    email?: unknown;
}

export interface RegistrationStats {
    player_count: number;
    captain_count: number;
    starter_count: number;
    missing_email_count: number;
    registration_complete: boolean;
}

/**
 * A registration is complete when the roster is valid:
 *  - exactly 1 captain
 *  - at least 4 starters
 *  - at least 5 players total
 *  - a non-empty email for every player (email is mandatory per player)
 */
export function computeRegistrationStats(players: ReadonlyArray<PlayerRegistrationShape>): RegistrationStats {
    let captain_count = 0;
    let starter_count = 0;
    let missing_email_count = 0;
    for (const p of players) {
        const email = p.email;
        if (typeof email !== 'string' || email.trim() === '') missing_email_count++;
        if (p.role === 'captain') captain_count++;
        if (p.role === 'starter') starter_count++;
    }
    const player_count = players.length;
    const registration_complete =
        captain_count === 1 &&
        starter_count >= 4 &&
        player_count >= 5 &&
        missing_email_count === 0;
    return { player_count, captain_count, starter_count, missing_email_count, registration_complete };
}

export function isRegistrationComplete(players: ReadonlyArray<PlayerRegistrationShape>): boolean {
    return computeRegistrationStats(players).registration_complete;
}
