/**
 * Guarded access to the ISOLATED database used for payment simulation and
 * final-state assertions.
 *
 * Safety:
 *  - Requires an explicit `E2E_DATABASE_URL` (never falls back to DATABASE_URL).
 *  - Only rows owned by this test run (team names matching /^E2E\b/) are ever
 *    touched, and `markTeamPaid` additionally requires the team to still be in
 *    the `pending_payment` / `pending` state of the active championship.
 *  - The write path is only reached when E2E_SIMULATE_PAYMENT=true (see env.ts).
 */

import { neon } from '@neondatabase/serverless';
import postgres from 'postgres';
import { config } from './env';

type DbRow = Record<string, unknown>;

type SqlLike = <T = DbRow>(
  strings: TemplateStringsArray,
  ...values: unknown[]
) => Promise<T[]>;

let client: SqlLike | null = null;

function getClient(): SqlLike {
  if (!client) {
    if (!config.databaseUrl) {
      throw new Error('E2E_DATABASE_URL is not set; cannot access the isolated database.');
    }
    const url = config.databaseUrl;
    try {
      const host = new URL(url).hostname.toLowerCase();
      client = host.endsWith('neon.tech')
        ? (neon(url) as unknown as SqlLike)
        : (postgres(url, { max: 10 }) as unknown as SqlLike);
    } catch {
      client = neon(url) as unknown as SqlLike;
    }
  }
  return client;
}

function assertSafeTeamName(teamName: string): void {
  if (!/^E2E\b/.test(teamName)) {
    throw new Error(`[e2e] Refusing to touch DB rows for non-E2E team name "${teamName}".`);
  }
}

/**
 * Stand-in for the Mercado Pago webhook effect on the isolated DB: flips the
 * freshly-created team to payment_status='paid' + status='approved' (the webhook
 * auto-approves the team on payment confirmation).
 * Returns the team id, or null when no matching pending team was found.
 */
export async function markTeamPaid(teamName: string): Promise<number | null> {
  assertSafeTeamName(teamName);
  const rows = await getClient()`
    UPDATE teams
    SET payment_status = 'paid',
        status = 'approved',
        paid_at = NOW(),
        updated_at = NOW()
    WHERE name = ${teamName}
      AND status = 'pending_payment'
      AND payment_status = 'pending'
      AND championship_id = (
        SELECT id FROM championships
        WHERE is_active = TRUE
        ORDER BY created_at DESC
        LIMIT 1
      )
    RETURNING id
  `;
  return rows.length > 0 ? Number(rows[0].id) : null;
}

/**
 * Deletes the team created by this test run (any status) from the isolated DB.
 *
 * Every suite registers a team for the SAME captain, and the registration
 * guard rejects a captain who already holds a pending_approval/approved team —
 * so each suite must clean up its own team after running, or the next suite
 * would be rejected with 409.
 */
export async function deleteTeam(teamName: string): Promise<boolean> {
  assertSafeTeamName(teamName);
  const rows = await getClient()`
    DELETE FROM teams
    WHERE name = ${teamName}
      AND championship_id = (
        SELECT id FROM championships
        WHERE is_active = TRUE
        ORDER BY created_at DESC
        LIMIT 1
      )
    RETURNING id
  `;
  return rows.length > 0;
}

export interface TeamDbState {
  id: number;
  status: string;
  payment_status: string;
}

export async function getTeamDbState(teamName: string): Promise<TeamDbState | null> {
  assertSafeTeamName(teamName);
  const rows = await getClient()`
    SELECT id, status, payment_status
    FROM teams
    WHERE name = ${teamName}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return {
    id: Number(rows[0].id),
    status: String(rows[0].status),
    payment_status: String(rows[0].payment_status),
  };
}
