// Tests for the server-only Mercado Pago helper (lib/mercadopago.ts):
// explicit sandbox/production selection, no URL fallback, and the strict
// paid-amount source used by the webhook.

import {
    getMercadoPagoMode,
    isSandboxMode,
    getCheckoutUrl,
    getPaymentPaidAmountCents,
    getPaymentTransactionAmountCents,
} from '@/lib/mercadopago';

const SANDBOX_URL = 'https://sandbox.mercadopago.com.br/checkout/v1/redirect?pref_id=pref_x';
const PROD_URL = 'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=pref_x';

const FULL_PREFERENCE = {
    init_point: PROD_URL,
    sandbox_init_point: SANDBOX_URL,
};

beforeEach(() => {
    delete process.env.MERCADOPAGO_MODE;
    delete process.env.MERCADOPAGO_ACCESS_TOKEN;
});

describe('getMercadoPagoMode — explicit sandbox/production selection', () => {
    it('defaults to sandbox when MERCADOPAGO_MODE is unset (safe default)', () => {
        delete process.env.MERCADOPAGO_MODE;
        expect(getMercadoPagoMode()).toBe('sandbox');
        expect(isSandboxMode()).toBe(true);
    });

    it('returns sandbox for MERCADOPAGO_MODE=sandbox', () => {
        process.env.MERCADOPAGO_MODE = 'sandbox';
        expect(getMercadoPagoMode()).toBe('sandbox');
        expect(isSandboxMode()).toBe(true);
    });

    it('returns production only for the exact value "production"', () => {
        process.env.MERCADOPAGO_MODE = 'production';
        expect(getMercadoPagoMode()).toBe('production');
        expect(isSandboxMode()).toBe(false);
    });

    it.each(['PRODUCTION', 'Production', '  production  '])(
        'accepts "%s" case-insensitively as production',
        (value) => {
            process.env.MERCADOPAGO_MODE = value;
            expect(getMercadoPagoMode()).toBe('production');
        }
    );

    it.each(['staging', 'live', 'test', 'prod', '', 'sandbox '])(
        'treats "%s" as sandbox (never accidentally production)',
        (value) => {
            process.env.MERCADOPAGO_MODE = value;
            expect(getMercadoPagoMode()).toBe('sandbox');
        }
    );
});

describe('getCheckoutUrl — never falls back to the wrong environment', () => {
    it('returns sandbox_init_point in sandbox mode', () => {
        process.env.MERCADOPAGO_MODE = 'sandbox';
        expect(getCheckoutUrl(FULL_PREFERENCE)).toBe(SANDBOX_URL);
    });

    it('returns init_point in production mode', () => {
        process.env.MERCADOPAGO_MODE = 'production';
        expect(getCheckoutUrl(FULL_PREFERENCE)).toBe(PROD_URL);
    });

    it('throws when sandbox is configured but sandbox_init_point is missing — even if init_point exists', () => {
        process.env.MERCADOPAGO_MODE = 'sandbox';
        // The production URL exists, but in sandbox we must never fall back to it.
        expect(() => getCheckoutUrl({ init_point: PROD_URL })).toThrow(/sandbox_init_point/);
        expect(() => getCheckoutUrl({ init_point: PROD_URL })).toThrow(/refusing to fall back/i);
    });

    it('throws when sandbox_init_point is an empty/whitespace string in sandbox mode', () => {
        process.env.MERCADOPAGO_MODE = 'sandbox';
        expect(() => getCheckoutUrl({ init_point: PROD_URL, sandbox_init_point: '   ' })).toThrow(/sandbox_init_point/);
    });

    it('throws when production is configured but init_point is missing — even if sandbox_init_point exists', () => {
        process.env.MERCADOPAGO_MODE = 'production';
        expect(() => getCheckoutUrl({ sandbox_init_point: SANDBOX_URL })).toThrow(/init_point/);
    });
});

describe('getPaymentPaidAmountCents — strict paid-amount source', () => {
    it('reads transaction_details.total_paid_amount', () => {
        expect(getPaymentPaidAmountCents({
            transaction_amount: 50,
            transaction_details: { total_paid_amount: 49.5 },
        })).toBe(4950);
    });

    it('returns null when total_paid_amount is absent (never falls back to transaction_amount)', () => {
        expect(getPaymentPaidAmountCents({ transaction_amount: 50 })).toBeNull();
    });

    it('rounds float amounts to cents', () => {
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: 50.004 } })).toBe(5000);
    });

    it('returns null for a missing amount', () => {
        expect(getPaymentPaidAmountCents({})).toBeNull();
        expect(getPaymentPaidAmountCents(null)).toBeNull();
    });

    it('returns null for zero or negative amounts (never accepted as valid)', () => {
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: 0 } })).toBeNull();
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: -5 } })).toBeNull();
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: '-50' } })).toBeNull();
    });

    it('accepts numeric strings and converts them to correct cents', () => {
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: '50' } })).toBe(5000);
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: '49.5' } })).toBe(4950);
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: '50.00' } })).toBe(5000);
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: '49.5' }, transaction_amount: 50 })).toBe(4950);
    });

    it('returns null for non-numeric or non-finite strings', () => {
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: 'abc' } })).toBeNull();
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: '' } })).toBeNull();
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: 'Infinity' } })).toBeNull();
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: 'NaN' } })).toBeNull();
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: '0x10' } })).toBeNull();
        expect(getPaymentPaidAmountCents({ transaction_details: { total_paid_amount: '1e3' } })).toBeNull();
    });

    it('returns null when total_paid_amount is zero even if transaction_amount is set', () => {
        expect(getPaymentPaidAmountCents({
            transaction_amount: 50,
            transaction_details: { total_paid_amount: 0 },
        })).toBeNull();
    });
});

describe('getPaymentTransactionAmountCents — strict requested-amount source', () => {
    it('converts transaction_amount to cents', () => {
        expect(getPaymentTransactionAmountCents({ transaction_amount: 50 })).toBe(5000);
        expect(getPaymentTransactionAmountCents({ transaction_amount: 49.5 })).toBe(4950);
    });

    it('accepts numeric strings and converts them to correct cents', () => {
        expect(getPaymentTransactionAmountCents({ transaction_amount: '50' })).toBe(5000);
        expect(getPaymentTransactionAmountCents({ transaction_amount: '49.5' })).toBe(4950);
        expect(getPaymentTransactionAmountCents({ transaction_amount: '50.00' })).toBe(5000);
    });

    it('returns null for missing, zero, negative or non-numeric amounts', () => {
        expect(getPaymentTransactionAmountCents({})).toBeNull();
        expect(getPaymentTransactionAmountCents({ transaction_amount: 0 })).toBeNull();
        expect(getPaymentTransactionAmountCents({ transaction_amount: -5 })).toBeNull();
        expect(getPaymentTransactionAmountCents({ transaction_amount: 'abc' })).toBeNull();
        expect(getPaymentTransactionAmountCents({ transaction_amount: 'Infinity' })).toBeNull();
        expect(getPaymentTransactionAmountCents({ transaction_amount: 'NaN' })).toBeNull();
        expect(getPaymentTransactionAmountCents({ transaction_amount: '0x10' })).toBeNull();
    });
});

describe('getMercadoPago — testToken option is sandbox-only and the token stays server-side', () => {
    it('enables options.testToken in sandbox mode', () => {
        jest.resetModules();
        process.env.MERCADOPAGO_ACCESS_TOKEN = 'TEST-123';
        process.env.MERCADOPAGO_MODE = 'sandbox';
        const { getMercadoPago } = require('@/lib/mercadopago') as typeof import('@/lib/mercadopago');
        const { config } = getMercadoPago();
        expect(config.accessToken).toBe('TEST-123');
        expect(config.options).toEqual({ testToken: true });
    });

    it('does NOT set testToken in production mode', () => {
        jest.resetModules();
        process.env.MERCADOPAGO_ACCESS_TOKEN = 'APP_USR-456';
        process.env.MERCADOPAGO_MODE = 'production';
        const { getMercadoPago } = require('@/lib/mercadopago') as typeof import('@/lib/mercadopago');
        const { config } = getMercadoPago();
        expect(config.accessToken).toBe('APP_USR-456');
        expect(config.options).toBeUndefined();
    });

    it('throws when the access token is missing', () => {
        jest.resetModules();
        delete process.env.MERCADOPAGO_ACCESS_TOKEN;
        const { getMercadoPago } = require('@/lib/mercadopago') as typeof import('@/lib/mercadopago');
        expect(() => getMercadoPago()).toThrow(/MERCADOPAGO_ACCESS_TOKEN/);
    });
});
