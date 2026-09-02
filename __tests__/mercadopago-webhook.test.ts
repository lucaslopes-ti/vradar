import { NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { Payment, WebhookSignatureValidator } from 'mercadopago';
import { sendTeamPaymentReceivedEmail } from '@/app/api/championship/team-emails';
import { POST as mpWebhookPost } from '@/app/api/webhook/mercadopago/route';

// ── Mocks (hoisted by ts-jest, so they apply to the route import above) ──

jest.mock('@/lib/db', () => {
    const mockSql = jest.fn();
    const mockGetSql = jest.fn(() => jest.fn());
    return { sql: mockSql, getSql: mockGetSql, __esModule: true };
});

jest.mock('@/lib/mercadopago', () => {
    // Keep the real helpers (getPaymentPaidAmountCents, getMercadoPagoMode)
    // so the paid-amount logic is exercised; only the SDK config is stubbed.
    const actual = jest.requireActual('@/lib/mercadopago');
    return {
        __esModule: true,
        ...actual,
        getMercadoPago: jest.fn(() => ({ config: { accessToken: 'TEST_TOKEN' } })),
    };
});

jest.mock('mercadopago', () => {
    const mockPaymentGet = jest.fn();
    const mockValidate = jest.fn();
    return {
        Payment: Object.assign(jest.fn(() => ({ get: mockPaymentGet })), {
            __mockPaymentGet: mockPaymentGet,
        }),
        WebhookSignatureValidator: Object.assign({ validate: mockValidate }, {
            __mockValidate: mockValidate,
        }),
        __esModule: true,
    };
});

jest.mock('@/app/api/championship/team-emails', () => {
    const mockSendTeamPaymentReceivedEmail = jest.fn();
    return { sendTeamPaymentReceivedEmail: mockSendTeamPaymentReceivedEmail, __esModule: true };
});

// ── Test doubles ──

const mockSql = sql as unknown as jest.Mock;
const MockPayment = Payment as unknown as jest.Mock & { __mockPaymentGet: jest.Mock };
const mockPaymentGet = MockPayment.__mockPaymentGet;
const mockValidate = (WebhookSignatureValidator as unknown as {
    validate: jest.Mock;
    __mockValidate: jest.Mock;
}).__mockValidate;
const mockSendTeamEmail = sendTeamPaymentReceivedEmail as unknown as jest.Mock;

process.env.MERCADOPAGO_WEBHOOK_SECRET = 'test-webhook-secret';

function sqlText(call: unknown[]): string {
    return (call[0] as readonly string[]).join('?');
}

function mpRequest(dataId: string, type: string = 'payment'): NextRequest {
    return new NextRequest(`http://localhost/api/webhook/mercadopago?type=${type}&data.id=${dataId}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-signature': 'ts=1,v1=abc123',
            'x-request-id': 'req_test_1',
        },
        body: JSON.stringify({ type, data: { id: dataId } }),
    });
}

function approvedPayment(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        id: 123456,
        status: 'approved',
        external_reference: '5',
        currency_id: 'BRL',
        transaction_amount: 50,
        transaction_details: { total_paid_amount: 50 },
        metadata: { preference_id: 'pref_test_123' },
        ...overrides,
    };
}

function mpTeamRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        id: 5,
        name: 'Test Team',
        contact_email: 'cap@test.com',
        mp_preference_id: 'pref_test_123',
        inscription_fee_cents: 5000,
        ...overrides,
    };
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
    process.env.MERCADOPAGO_WEBHOOK_SECRET = 'test-webhook-secret';
    mockSql.mockResolvedValue([]);
    mockValidate.mockImplementation(() => {}); // signature valid by default
});

afterEach(() => {
    jest.restoreAllMocks();
});

// ────────────────────────────────────────────
// POST /api/webhook/mercadopago
// ────────────────────────────────────────────

describe('POST /api/webhook/mercadopago', () => {
    it('acknowledges the webhook without retry when MERCADOPAGO_WEBHOOK_SECRET is not configured', async () => {
        delete process.env.MERCADOPAGO_WEBHOOK_SECRET;

        const res = await mpWebhookPost(mpRequest('123456'));
        const data = await res.json();

        // Webhook is intentionally disabled; a non-retryable 200 prevents
        // Mercado Pago from retrying indefinitely.
        expect(res.status).toBe(200);
        expect(data.received).toBe(true);
        expect(mockValidate).not.toHaveBeenCalled();
        expect(mockPaymentGet).not.toHaveBeenCalled();
        expect(mockSql).not.toHaveBeenCalled();
    });

    it('returns 401 and performs no work when the x-signature header is missing', async () => {
        // The mocked validator rejects — same path the real validator takes on
        // a missing/invalid signature, so no HMAC is computed in the test.
        mockValidate.mockImplementation(() => {
            throw new Error('Invalid signature');
        });

        const req = new NextRequest('http://localhost/api/webhook/mercadopago?type=payment&data.id=123456', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type: 'payment', data: { id: '123456' } }),
        });

        const res = await mpWebhookPost(req);
        const data = await res.json();

        expect(res.status).toBe(401);
        expect(data.error).toBe('Invalid signature');
        expect(mockPaymentGet).not.toHaveBeenCalled();
        expect(mockSql).not.toHaveBeenCalled();
        expect(mockSendTeamEmail).not.toHaveBeenCalled();
    });

    it('returns 401 and performs no work when the signature is invalid', async () => {
        mockValidate.mockImplementation(() => {
            throw new Error('Invalid signature');
        });

        const res = await mpWebhookPost(mpRequest('123456'));
        const data = await res.json();

        expect(res.status).toBe(401);
        expect(data.error).toBe('Invalid signature');
        expect(mockPaymentGet).not.toHaveBeenCalled();
        expect(mockSql).not.toHaveBeenCalled();
        expect(mockSendTeamEmail).not.toHaveBeenCalled();
    });

    it('marks the team as paid and emails the captain once for an approved payment', async () => {
        mockPaymentGet.mockResolvedValueOnce(approvedPayment());
        mockSql.mockResolvedValueOnce([mpTeamRow()]); // SELECT team + championship
        mockSql.mockResolvedValueOnce([{ id: 5, name: 'Test Team', contact_email: 'cap@test.com' }]); // UPDATE RETURNING

        const res = await mpWebhookPost(mpRequest('123456'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.received).toBe(true);

        // Signature validated against the data.id and the configured secret
        expect(mockValidate).toHaveBeenCalledWith(expect.objectContaining({
            dataId: '123456',
            secret: 'test-webhook-secret',
            toleranceSeconds: 300,
        }));

        // Payment confirmed via the Mercado Pago API with the payment id
        expect(mockPaymentGet).toHaveBeenCalledTimes(1);
        expect(mockPaymentGet).toHaveBeenCalledWith({ id: '123456' });

        // SELECT team JOIN championship, bound teamId = external_reference = 5
        expect(mockSql).toHaveBeenCalledTimes(2);
        const selectCall = mockSql.mock.calls[0];
        expect(sqlText(selectCall)).toContain('FROM teams t');
        expect(sqlText(selectCall)).toContain('JOIN championships c');
        expect(selectCall[1]).toBe(5);

        // Guarded UPDATE flips pending → paid/approved (auto-approval) with RETURNING
        const updateCall = mockSql.mock.calls[1];
        const updateSql = sqlText(updateCall);
        expect(updateSql).toContain('UPDATE teams');
        expect(updateSql).toContain("payment_status = 'paid'");
        expect(updateSql).toContain("status = 'approved'");
        expect(updateSql).toContain("AND payment_status = 'pending'");
        expect(updateSql).toContain('RETURNING id, name, contact_email');
        // Params: [mp_payment_id, amount_paid_cents, team_id]
        expect(updateCall[1]).toBe('123456');
        expect(updateCall[2]).toBe(5000);
        expect(updateCall[3]).toBe(5);

        // Confirmation email sent exactly once to the captain
        expect(mockSendTeamEmail).toHaveBeenCalledTimes(1);
        expect(mockSendTeamEmail).toHaveBeenCalledWith('cap@test.com', 'Test Team');
    });

    it('returns 200 without UPDATE/email when the paid amount diverges from the fee', async () => {
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({ transaction_amount: 99 }));
        mockSql.mockResolvedValueOnce([mpTeamRow()]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        expect(mockSql).toHaveBeenCalledTimes(1); // only the SELECT
        expect(mockSendTeamEmail).not.toHaveBeenCalled();
    });

    it('returns 200 without writing when the payment is not approved', async () => {
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({ status: 'pending' }));

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        expect(mockSql).not.toHaveBeenCalled();
        expect(mockSendTeamEmail).not.toHaveBeenCalled();
    });

    it('is idempotent on re-delivery: UPDATE returning [] → 200 without a duplicate email', async () => {
        mockPaymentGet.mockResolvedValueOnce(approvedPayment());
        mockSql.mockResolvedValueOnce([mpTeamRow()]);
        mockSql.mockResolvedValueOnce([]); // UPDATE RETURNING matched 0 rows (already processed)

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        expect(mockSql).toHaveBeenCalledTimes(2);
        expect(mockSendTeamEmail).not.toHaveBeenCalled();
    });

    it('accepts an approved payment from a previous preference for the same teamId (resume-payment changed mp_preference_id)', async () => {
        // The team re-registered via resume-payment and now holds a NEW
        // preference id; the payment was created against the OLD preference.
        // external_reference (the teamId) is the authoritative link, so the
        // payment is still accepted and the team is confirmed.
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({
            metadata: { preference_id: 'pref_old' },
        }));
        mockSql.mockResolvedValueOnce([mpTeamRow({ mp_preference_id: 'pref_new' })]);
        mockSql.mockResolvedValueOnce([{ id: 5, name: 'Test Team', contact_email: 'cap@test.com' }]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        // SELECT team + guarded UPDATE only — no backfill, no rejection.
        expect(mockSql).toHaveBeenCalledTimes(2);
        const updateCall = mockSql.mock.calls[1];
        expect(sqlText(updateCall)).toContain("payment_status = 'paid'");
        expect(sqlText(updateCall)).toContain("status = 'approved'");
        expect(mockSendTeamEmail).toHaveBeenCalledTimes(1);
    });

    it('validates the requested amount (transaction_amount) against the fee and persists total_paid_amount', async () => {
        // The preference charged R$ 50 (transaction_amount) which matches the
        // fee; the buyer actually paid R$ 49 due to a discount/fee difference.
        // The fee check uses the requested amount; the persisted record uses
        // the actual paid amount (total_paid_amount).
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({
            transaction_amount: 50,
            transaction_details: { total_paid_amount: 49 },
        }));
        mockSql.mockResolvedValueOnce([mpTeamRow()]);
        mockSql.mockResolvedValueOnce([{ id: 5, name: 'Test Team', contact_email: 'cap@test.com' }]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        expect(mockSql).toHaveBeenCalledTimes(2);
        const updateCall = mockSql.mock.calls[1];
        expect(updateCall[2]).toBe(4900); // amount_paid_cents from total_paid_amount
        expect(mockSendTeamEmail).toHaveBeenCalledTimes(1);
    });

    it('rejects the payment when the requested amount (transaction_amount) does not match the fee', async () => {
        // The requested amount differs from the fee — the checkout charged the
        // wrong value, so the payment must not mark the team as paid.
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({
            transaction_amount: 49,
            transaction_details: { total_paid_amount: 49 },
        }));
        mockSql.mockResolvedValueOnce([mpTeamRow()]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        // Only the SELECT ran; the mismatch (4900 != 5000) blocked the UPDATE.
        expect(mockSql).toHaveBeenCalledTimes(1);
        expect(mockSendTeamEmail).not.toHaveBeenCalled();
    });

    it('marks the team as paid with the actual total_paid_amount when it matches the fee', async () => {
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({
            transaction_amount: 50,
            transaction_details: { total_paid_amount: 50 },
        }));
        mockSql.mockResolvedValueOnce([mpTeamRow()]);
        mockSql.mockResolvedValueOnce([{ id: 5, name: 'Test Team', contact_email: 'cap@test.com' }]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        const updateCall = mockSql.mock.calls[1];
        expect(updateCall[2]).toBe(5000); // amount_paid_cents from the actual paid amount
        expect(mockSendTeamEmail).toHaveBeenCalledTimes(1);
    });

    it('returns 200 without writing when total_paid_amount is zero even if transaction_amount matches the fee', async () => {
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({
            transaction_amount: 50,
            transaction_details: { total_paid_amount: 0 },
        }));
        mockSql.mockResolvedValueOnce([mpTeamRow()]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        expect(mockSql).toHaveBeenCalledTimes(1); // only the SELECT
        expect(mockSendTeamEmail).not.toHaveBeenCalled();
    });

    it('returns 200 without writing when total_paid_amount is absent even if transaction_amount matches the fee', async () => {
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({
            transaction_amount: 50,
            transaction_details: undefined,
        }));
        mockSql.mockResolvedValueOnce([mpTeamRow()]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        expect(mockSql).toHaveBeenCalledTimes(1); // only the SELECT
        expect(mockSendTeamEmail).not.toHaveBeenCalled();
    });

    it('returns 500 when the Mercado Pago payment API lookup fails (transient failure → retry)', async () => {
        mockPaymentGet.mockRejectedValueOnce(new Error('network timeout'));

        const res = await mpWebhookPost(mpRequest('123456'));

        // A transient API failure must NOT be acknowledged as 200 — the 5xx
        // makes Mercado Pago retry the notification.
        expect(res.status).toBe(500);
        expect(mockSql).not.toHaveBeenCalled();
        expect(mockSendTeamEmail).not.toHaveBeenCalled();
    });

    it('accepts a payment for a team without mp_preference_id when the payment carries no preference_id (external_reference is authoritative)', async () => {
        // Team never got a preference persisted (e.g. preference creation
        // failed after registration) and the payment response carries no
        // preference id either. external_reference (the teamId) is the
        // authoritative link, so the payment is still accepted.
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({
            metadata: undefined,
            preference_id: undefined,
        }));
        mockSql.mockResolvedValueOnce([mpTeamRow({ mp_preference_id: null })]);
        mockSql.mockResolvedValueOnce([{ id: 5, name: 'Test Team', contact_email: 'cap@test.com' }]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        // SELECT team + guarded UPDATE only — no backfill UPDATE ran.
        expect(mockSql).toHaveBeenCalledTimes(2);

        // The UPDATE flips the team to exactly the existing listing criterion:
        // status='approved' AND payment_status='paid', so the team shows up in
        // the public/authenticated championship team listing.
        const updateCall = mockSql.mock.calls[1];
        const updateSql = sqlText(updateCall);
        expect(updateSql).toContain('UPDATE teams');
        expect(updateSql).toContain("payment_status = 'paid'");
        expect(updateSql).toContain("status = 'approved'");
        expect(updateSql).toContain("AND payment_status = 'pending'");
        expect(updateCall[1]).toBe('123456'); // mp_payment_id
        expect(updateCall[2]).toBe(5000);     // amount_paid_cents
        expect(updateCall[3]).toBe(5);        // team id

        expect(mockSendTeamEmail).toHaveBeenCalledTimes(1);
        expect(mockSendTeamEmail).toHaveBeenCalledWith('cap@test.com', 'Test Team');
    });

    it('backfills mp_preference_id from the payment when the team has none and the payment carries one', async () => {
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({
            metadata: { preference_id: 'pref_backfill' },
        }));
        mockSql.mockResolvedValueOnce([mpTeamRow({ mp_preference_id: null })]);
        mockSql.mockResolvedValueOnce([]); // backfill UPDATE
        mockSql.mockResolvedValueOnce([{ id: 5, name: 'Test Team', contact_email: 'cap@test.com' }]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        expect(mockSql).toHaveBeenCalledTimes(3);

        // Backfill UPDATE persisted the payment's preference id on the team.
        const backfillCall = mockSql.mock.calls[1];
        expect(sqlText(backfillCall)).toContain('UPDATE teams');
        expect(sqlText(backfillCall)).toContain('mp_preference_id');
        expect(backfillCall[1]).toBe('pref_backfill');
        expect(backfillCall[2]).toBe(5);

        // The team still flips to approved/paid (listing criterion).
        const updateCall = mockSql.mock.calls[2];
        expect(sqlText(updateCall)).toContain("payment_status = 'paid'");
        expect(sqlText(updateCall)).toContain("status = 'approved'");
        expect(mockSendTeamEmail).toHaveBeenCalledTimes(1);
    });

    it('accepts numeric string amounts and persists correct cents', async () => {
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({
            transaction_amount: '50',
            transaction_details: { total_paid_amount: '50' },
        }));
        mockSql.mockResolvedValueOnce([mpTeamRow()]);
        mockSql.mockResolvedValueOnce([{ id: 5, name: 'Test Team', contact_email: 'cap@test.com' }]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        expect(mockSql).toHaveBeenCalledTimes(2);
        const updateCall = mockSql.mock.calls[1];
        expect(updateCall[2]).toBe(5000); // amount_paid_cents from string total_paid_amount
        expect(mockSendTeamEmail).toHaveBeenCalledTimes(1);
    });

    it('rejects non-numeric string amounts without writing', async () => {
        mockPaymentGet.mockResolvedValueOnce(approvedPayment({ transaction_amount: 'abc' }));
        mockSql.mockResolvedValueOnce([mpTeamRow()]);

        const res = await mpWebhookPost(mpRequest('123456'));

        expect(res.status).toBe(200);
        expect(mockSql).toHaveBeenCalledTimes(1); // only the SELECT
        expect(mockSendTeamEmail).not.toHaveBeenCalled();
    });
});
