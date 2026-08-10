import { MercadoPagoConfig, Preference } from 'mercadopago';

// ── Explicit environment selection (server-only) ────────────────────────────
// The Checkout Pro environment is chosen through MERCADOPAGO_MODE, never
// inferred from the access-token prefix. Any value other than the exact string
// "production" (unset, mistyped, "sandbox") resolves to sandbox — the safe
// default — so a misconfigured variable can never route real traffic to a live
// checkout. The access token never leaves this server-side module.

export type MercadoPagoMode = 'sandbox' | 'production';

const SANDBOX_URL_KEY = 'sandbox_init_point';
const PRODUCTION_URL_KEY = 'init_point';

export function getMercadoPagoMode(): MercadoPagoMode {
    const mode = (process.env.MERCADOPAGO_MODE || '').trim().toLowerCase();
    return mode === 'production' ? 'production' : 'sandbox';
}

export function isSandboxMode(): boolean {
    return getMercadoPagoMode() === 'sandbox';
}

let mpConfig: MercadoPagoConfig | null = null;

export function getMercadoPago() {
    if (!mpConfig) {
        if (!process.env.MERCADOPAGO_ACCESS_TOKEN) {
            throw new Error('MERCADOPAGO_ACCESS_TOKEN is not configured');
        }
        // SDK >= 3.x supports `options.testToken` (sent as the X-Test-Token
        // header). It is only enabled in sandbox mode; production never sends
        // it, so real credentials are never treated as test credentials.
        const options = isSandboxMode() ? { testToken: true } : undefined;
        mpConfig = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN, options });
    }
    return {
        config: mpConfig,
        preference: new Preference(mpConfig),
    };
}

export interface CheckoutPreferenceLike {
    init_point?: string | null;
    sandbox_init_point?: string | null;
}

/**
 * Resolve the Checkout Pro URL for the current mode.
 *
 * The URL expected for the configured mode MUST be present and non-empty. It
 * NEVER falls back to the other environment's URL: in sandbox a missing
 * `sandbox_init_point` is a hard error (a sandbox checkout must never silently
 * send the user to a production checkout) and in production a missing
 * `init_point` is a hard error too. Callers are expected to log the thrown
 * details server-side and return a generic message to the client.
 */
export function getCheckoutUrl(preference: CheckoutPreferenceLike): string {
    const mode = getMercadoPagoMode();
    const key = mode === 'sandbox' ? SANDBOX_URL_KEY : PRODUCTION_URL_KEY;
    const url = preference[key];
    if (typeof url !== 'string' || url.trim() === '') {
        throw new Error(
            `Mercado Pago preference is missing "${key}" in ${mode} mode ` +
            `(mode=${mode}); refusing to fall back to the other environment checkout URL`
        );
    }
    return url;
}

/**
 * Extract the amount actually paid by the buyer, in cents.
 *
 * Prefers `transaction_details.total_paid_amount` (what the buyer really paid)
 * over `transaction_amount` (what was requested) so the persisted value never
 * contradicts the real transaction. Returns `null` when the value is missing
 * or not a positive finite number, so callers can reject inconsistent/zero
 * amounts instead of silently accepting them.
 */
export function getPaymentPaidAmountCents(payment: unknown): number | null {
    const p = (payment ?? {}) as {
        transaction_amount?: unknown;
        transaction_details?: { total_paid_amount?: unknown };
    };
    const raw = p.transaction_details?.total_paid_amount ?? p.transaction_amount;
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return null;
    return Math.round(raw * 100);
}

/**
 * Extract the amount the buyer was requested to pay (transaction_amount), in
 * cents.
 *
 * This is the value the preference charged (unit_price), unaffected by
 * installment interest or fees that can inflate `total_paid_amount`. It is the
 * correct value to compare against `inscription_fee_cents` when validating that
 * the buyer paid the inscription fee. Returns `null` when missing/invalid.
 */
export function getPaymentTransactionAmountCents(payment: unknown): number | null {
    const p = (payment ?? {}) as { transaction_amount?: unknown };
    const raw = p.transaction_amount;
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return null;
    return Math.round(raw * 100);
}
