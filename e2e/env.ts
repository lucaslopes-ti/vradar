/**
 * E2E configuration, environment loading and safety guards.
 *
 * The suite never touches production by default:
 *  - `E2E_BASE_URL` must resolve to a loopback/private host (or an explicit
 *    tunnel host when `E2E_ALLOW_REMOTE=1` is set).
 *  - Production-looking hosts (`vradar.com.br`, `*.vercel.app`) are rejected.
 *  - Payment/checkout flows require `MERCADOPAGO_MODE=sandbox`.
 *  - Mutating the isolated database requires an explicit `E2E_SIMULATE_PAYMENT=true`
 *    plus an explicit `E2E_DATABASE_URL` (there is no fallback to `DATABASE_URL`).
 *
 * When a required input is missing, the affected suites skip with a clear
 * message instead of failing.
 */

import * as dotenv from 'dotenv';

// Load `.env.local` then `.env` (the app's own convention). dotenv never
// overrides keys that are already present in the environment, so values set by
// the shell/CI always win.
dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ path: '.env', quiet: true });

const FORBIDDEN_HOST_SUFFIXES = ['vradar.com.br', 'vercel.app'];
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0']);

function isPrivateHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (LOOPBACK_HOSTS.has(h) || h === 'localhost.localdomain') return true;
  if (
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h) ||
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(h)
  ) {
    return true;
  }
  return h.endsWith('.localhost') || h.endsWith('.local');
}

export function assertSafeBaseUrl(raw: string | undefined): string {
  if (!raw || !raw.trim()) return '';
  const url = new URL(raw.trim());
  const host = url.hostname.toLowerCase();
  const forbidden = FORBIDDEN_HOST_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`));
  if (forbidden) {
    throw new Error(
      `[e2e] Refusing to run against "${host}" (production-looking host). ` +
        'E2E_BASE_URL must point to an isolated/local server.'
    );
  }
  if (!isPrivateHostname(host) && process.env.E2E_ALLOW_REMOTE !== '1') {
    throw new Error(
      `[e2e] Refusing to run against non-local host "${host}". ` +
        'For tunneled webhook testing set E2E_ALLOW_REMOTE=1 explicitly ' +
        '(and never point it at production).'
    );
  }
  return url.toString().replace(/\/+$/, '');
}

export interface E2EConfig {
  baseUrl: string;
  captainEmail: string;
  captainPassword: string;
  adminPassword: string;
  databaseUrl: string;
  simulatePayment: boolean;
  mpMode: string;
  mpBuyerEmail: string;
  mpBuyerPassword: string;
  browser: string;
  headed: boolean;
}

export const config: E2EConfig = {
  baseUrl: assertSafeBaseUrl(process.env.E2E_BASE_URL),
  captainEmail: (process.env.E2E_CAPTAIN_EMAIL || '').trim(),
  captainPassword: process.env.E2E_CAPTAIN_PASSWORD || '',
  adminPassword: process.env.E2E_ADMIN_PASSWORD || '',
  databaseUrl: (process.env.E2E_DATABASE_URL || '').trim(),
  simulatePayment: process.env.E2E_SIMULATE_PAYMENT === 'true',
  mpMode: (process.env.MERCADOPAGO_MODE || '').toLowerCase().trim(),
  mpBuyerEmail: (process.env.E2E_MP_TEST_BUYER_EMAIL || '').trim(),
  mpBuyerPassword: process.env.E2E_MP_TEST_BUYER_PASSWORD || '',
  browser: (process.env.E2E_BROWSER || 'chrome').trim().toLowerCase(),
  headed: process.env.E2E_HEADED === '1' || process.env.E2E_HEADED === 'true',
};

/** Returns the first non-empty reason, or null when everything is present. */
export function skipReason(...reasons: Array<string | null>): string | null {
  return reasons.find((r) => Boolean(r)) || null;
}

export function reasonBase(): string | null {
  return config.baseUrl
    ? null
    : 'E2E_BASE_URL is not set (point it at an isolated local/tunnel server). Skipping suite.';
}

export function reasonCaptain(): string | null {
  return skipReason(
    reasonBase(),
    config.captainEmail && config.captainPassword
      ? null
      : 'E2E_CAPTAIN_EMAIL / E2E_CAPTAIN_PASSWORD are not set (an email_verified user on the isolated DB). Skipping suite.'
  );
}

export function reasonSandbox(): string | null {
  return config.mpMode === 'sandbox'
    ? null
    : 'MERCADOPAGO_MODE is not "sandbox". Registration/payment scenarios are skipped so the suite never touches a production Mercado Pago flow.';
}

export function reasonAdmin(): string | null {
  return skipReason(
    reasonCaptain(),
    config.adminPassword
      ? null
      : 'E2E_ADMIN_PASSWORD is not set (must match ADMIN_PASSWORD of the isolated server). Skipping suite.'
  );
}

export function reasonRegistration(): string | null {
  return skipReason(reasonCaptain(), reasonSandbox());
}

export function reasonPaymentPath(): string | null {
  const admin = reasonAdmin();
  if (admin) return admin;
  const viaDb = config.simulatePayment && config.databaseUrl;
  const viaMp = Boolean(config.mpBuyerEmail && config.mpBuyerPassword);
  if (viaDb || viaMp) return null;
  return 'No payment path configured: set E2E_SIMULATE_PAYMENT=true + E2E_DATABASE_URL (deterministic) OR E2E_MP_TEST_BUYER_EMAIL/PASSWORD (real sandbox Checkout Pro UI). Skipping payment scenario.';
}

export function warnSkip(scope: string, reason: string): void {
  console.warn(`[e2e] ⏭️  Skipping "${scope}" — ${reason}`);
}
