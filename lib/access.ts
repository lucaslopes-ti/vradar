import { sql } from './db';

export interface AccessResult {
    allowed: boolean;
    source: 'paid' | 'trial' | 'championship_bonus' | 'none';
    expiresAt: Date | null;
}

// The `users.trial_expires_at` column may not exist in every environment yet.
// Cache the schema check per process so we don't hit information_schema on every call.
let _usersHasTrialColumn: boolean | null = null;

async function usersHasTrialColumn(): Promise<boolean> {
    if (_usersHasTrialColumn === null) {
        const rows = await sql`
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'users' AND column_name = 'trial_expires_at'
            LIMIT 1
        `;
        _usersHasTrialColumn = rows.length > 0;
    }
    return _usersHasTrialColumn;
}

/**
 * Returns the effective premium access for a user.
 *
 * Sources are evaluated strongest-first, so the result reflects the access
 * that lasts the longest:
 *   1. `paid`               — user paid for the VRadar premium product (never expires)
 *   2. `championship_bonus` — active vradar_bonuses row (may carry an expiry)
 *   3. `trial`              — trial window still open (users.trial_expires_at)
 *
 * Used by `/api/me` and `/api/download` to gate premium features.
 */
export async function hasPremiumAccess(userId: number): Promise<AccessResult> {
    const users = await sql`
        SELECT paid, created_at
        FROM users
        WHERE id = ${userId}
    `;

    if (users.length === 0) {
        return { allowed: false, source: 'none', expiresAt: null };
    }

    // Paid access never expires.
    if (users[0].paid) {
        return { allowed: true, source: 'paid', expiresAt: null };
    }

    // A championship bonus outranks a trial (NULLS FIRST picks a non-expiring bonus).
    const bonuses = await sql`
        SELECT expires_at
        FROM vradar_bonuses
        WHERE user_id = ${userId}
          AND revoked_at IS NULL
          AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY expires_at ASC NULLS FIRST
        LIMIT 1
    `;
    if (bonuses.length > 0) {
        return {
            allowed: true,
            source: 'championship_bonus',
            expiresAt: bonuses[0].expires_at ? new Date(bonuses[0].expires_at) : null,
        };
    }

    // Trial window — only queried when the column exists in the schema.
    if (await usersHasTrialColumn()) {
        const trials = await sql`
            SELECT trial_expires_at
            FROM users
            WHERE id = ${userId}
        `;
        const trialExpiresAt = trials[0]?.trial_expires_at ?? null;
        if (trialExpiresAt && new Date(trialExpiresAt).getTime() > Date.now()) {
            return {
                allowed: true,
                source: 'trial',
                expiresAt: new Date(trialExpiresAt),
            };
        }
    } else {
        // Legacy fallback: trial = 15 days from account creation (current schema has no column).
        const createdAt = users[0].created_at;
        if (createdAt) {
            const trialEnd = new Date(new Date(createdAt).getTime() + 15 * 24 * 60 * 60 * 1000);
            if (trialEnd.getTime() > Date.now()) {
                return {
                    allowed: true,
                    source: 'trial',
                    expiresAt: trialEnd,
                };
            }
        }
    }

    return { allowed: false, source: 'none', expiresAt: null };
}
