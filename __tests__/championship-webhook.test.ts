import { NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { getStripe } from '@/lib/stripe';
import { getResend } from '@/lib/email';
import { POST as webhookPost } from '@/app/api/webhook/route';

// ── Mocks (hoisted by ts-jest, so they apply to the route import above) ──

jest.mock('@/lib/db', () => {
    const mockSql = jest.fn();
    const mockGetSql = jest.fn(() => jest.fn());
    return { sql: mockSql, getSql: mockGetSql, __esModule: true };
});

jest.mock('@/lib/stripe', () => {
    const mockConstructEvent = jest.fn();
    return {
        getStripe: jest.fn(() => ({
            checkout: { sessions: { create: jest.fn() } },
            webhooks: { constructEvent: mockConstructEvent },
        })),
        __esModule: true,
    };
});

jest.mock('@/lib/email', () => {
    const mockSendEmail = jest.fn();
    return {
        getResend: jest.fn(() => ({ emails: { send: mockSendEmail } })),
        EMAIL_FROM: 'VRadar <noreply@vradar.com.br>',
        __esModule: true,
    };
});

// ── Test doubles ──

const mockSql = sql as unknown as jest.Mock;
const mockConstructEvent = (getStripe() as unknown as {
    checkout: { sessions: { create: jest.Mock } };
    webhooks: { constructEvent: jest.Mock };
}).webhooks.constructEvent;
const mockSendEmail = (getResend() as unknown as { emails: { send: jest.Mock } }).emails.send;

function sqlText(call: unknown[]): string {
    return (call[0] as readonly string[]).join('?');
}

function webhookRequest(event: Record<string, unknown>, signature?: string): NextRequest {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (signature !== undefined) headers['stripe-signature'] = signature;
    return new NextRequest('http://localhost/api/webhook', {
        method: 'POST',
        headers,
        body: JSON.stringify(event),
    });
}

function completedChampionshipEvent(teamId?: string): Record<string, unknown> {
    return {
        type: 'checkout.session.completed',
        data: {
            object: {
                id: 'cs_test_123',
                customer: 'cus_test_789',
                payment_intent: 'pi_test_456',
                metadata: teamId === undefined ? { type: 'championship_team' } : { type: 'championship_team', teamId },
            },
        },
    };
}

function completedUserPaymentEvent(): Record<string, unknown> {
    return {
        type: 'checkout.session.completed',
        data: {
            object: {
                id: 'cs_user_123',
                customer: 'cus_user_789',
                payment_intent: 'pi_user_456',
                metadata: { userId: '1', email: 'user@test.com' },
            },
        },
    };
}

function abandonedChampionshipEvent(type: 'checkout.session.expired' | 'checkout.session.async_payment_failed'): Record<string, unknown> {
    return {
        type,
        data: {
            object: {
                id: 'cs_test_123',
                metadata: { type: 'championship_team', teamId: '5' },
            },
        },
    };
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
    mockSql.mockResolvedValue([]);
});

afterEach(() => {
    jest.restoreAllMocks();
});

// ────────────────────────────────────────────
// Webhook signature validation
// ────────────────────────────────────────────

describe('POST /api/webhook — signature validation', () => {
    it('returns 400 when the stripe-signature header is missing', async () => {
        const res = await webhookPost(webhookRequest(completedChampionshipEvent('5')));
        const data = await res.json();

        expect(res.status).toBe(400);
        expect(data.error).toBe('Missing stripe-signature header');
    });

    it('returns 400 when the signature verification fails', async () => {
        mockConstructEvent.mockImplementation(() => {
            throw new Error('Signature verification failed');
        });

        const res = await webhookPost(webhookRequest(completedChampionshipEvent('5'), 'bad-signature'));
        const data = await res.json();

        expect(res.status).toBe(400);
        expect(data.error).toBe('Webhook signature verification failed');
        expect(mockSql).not.toHaveBeenCalled();
    });
});

// ────────────────────────────────────────────
// Championship team payment handling
// ────────────────────────────────────────────

describe('POST /api/webhook — championship team payment', () => {
    it('marks the team as paid and pending_approval, stores the intent, and emails the captain', async () => {
        mockConstructEvent.mockReturnValue(completedChampionshipEvent('5'));
        mockSql.mockResolvedValueOnce([{ id: 5, name: 'Test Team', contact_email: 'cap@test.com' }]);

        const res = await webhookPost(webhookRequest(completedChampionshipEvent('5'), 'valid-sig'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.received).toBe(true);

        // SELECT + UPDATE
        expect(mockSql).toHaveBeenCalledTimes(2);
        const updateCall = mockSql.mock.calls[1];
        const updateSql = sqlText(updateCall);
        expect(updateSql).toContain('UPDATE teams');
        expect(updateSql).toContain("payment_status = 'paid'");
        expect(updateSql).toContain("status = 'pending_approval'");
        expect(updateSql).toContain('stripe_payment_intent_id');
        expect(updateSql).toContain('AND payment_status');
        // Bound params: [payment_intent_id, team_id]
        expect(updateCall[1]).toBe('pi_test_456');
        expect(updateCall[2]).toBe(5);

        // Confirmation email sent to the captain
        expect(mockSendEmail).toHaveBeenCalledTimes(1);
        expect(mockSendEmail.mock.calls[0][0].to).toEqual(['cap@test.com']);
        expect(mockSendEmail.mock.calls[0][0].subject).toContain('Inscrição recebida');
    });

    it('logs and returns 200 when the teamId metadata is missing', async () => {
        mockConstructEvent.mockReturnValue(completedChampionshipEvent());

        const res = await webhookPost(webhookRequest(completedChampionshipEvent(), 'valid-sig'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.received).toBe(true);
        expect(mockSql).not.toHaveBeenCalled();
        expect(console.error).toHaveBeenCalled();
    });

    it('logs and returns 200 when the teamId metadata is invalid', async () => {
        mockConstructEvent.mockReturnValue(completedChampionshipEvent('abc'));

        const res = await webhookPost(webhookRequest(completedChampionshipEvent('abc'), 'valid-sig'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.received).toBe(true);
        expect(mockSql).not.toHaveBeenCalled();
        expect(console.error).toHaveBeenCalled();
    });

    it('logs and returns 200 when the team does not exist', async () => {
        mockConstructEvent.mockReturnValue(completedChampionshipEvent('5'));
        mockSql.mockResolvedValueOnce([]);

        const res = await webhookPost(webhookRequest(completedChampionshipEvent('5'), 'valid-sig'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.received).toBe(true);
        expect(mockSql).toHaveBeenCalledTimes(1); // only the SELECT
        expect(console.error).toHaveBeenCalled();
    });

    it('is idempotent on re-delivery: the UPDATE keeps the payment_status guard', async () => {
        // First delivery: team is still pending
        mockConstructEvent.mockReturnValue(completedChampionshipEvent('5'));
        mockSql.mockResolvedValueOnce([{ id: 5, name: 'Test Team', contact_email: 'cap@test.com' }]);
        const first = await webhookPost(webhookRequest(completedChampionshipEvent('5'), 'valid-sig'));
        expect(first.status).toBe(200);
        expect(mockSendEmail).toHaveBeenCalledTimes(1);

        // Re-delivery: the team is already paid. The UPDATE is issued with
        // `AND payment_status = 'pending'`, so a real DB would match 0 rows.
        jest.clearAllMocks();
        mockSql.mockResolvedValueOnce([{ id: 5, name: 'Test Team', contact_email: 'cap@test.com', payment_status: 'paid' }]);

        const second = await webhookPost(webhookRequest(completedChampionshipEvent('5'), 'valid-sig'));
        expect(second.status).toBe(200);

        const updateCall = mockSql.mock.calls.find((c) => sqlText(c).includes('UPDATE teams'));
        expect(updateCall).toBeDefined();
        expect(sqlText(updateCall as unknown[])).toContain("AND payment_status = 'pending'");
    });
});

// ────────────────────────────────────────────
// Existing user payment flow (unchanged)
// ────────────────────────────────────────────

describe('POST /api/webhook — existing user payment flow', () => {
    it('keeps the user payment flow for sessions without championship_team metadata', async () => {
        mockConstructEvent.mockReturnValue(completedUserPaymentEvent());

        const res = await webhookPost(webhookRequest(completedUserPaymentEvent(), 'valid-sig'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.received).toBe(true);

        // User UPDATE is issued with the userId as a bound param.
        // Params: [customerId, sessionId, userId]
        expect(mockSql).toHaveBeenCalledTimes(1);
        const updateCall = mockSql.mock.calls[0];
        expect(sqlText(updateCall)).toContain('UPDATE users');
        expect(updateCall[1]).toBe('cus_user_789');
        expect(updateCall[3]).toBe(1);

        // Support notification email is sent (plain string recipient in the existing flow)
        expect(mockSendEmail).toHaveBeenCalledTimes(1);
        expect(mockSendEmail.mock.calls[0][0].to).toBe('vradar.oficial@gmail.com');
        expect(mockSendEmail.mock.calls[0][0].subject).toBe('Nova Compra Confirmada - VRadar');
    });
});

// ────────────────────────────────────────────
// Abandoned / failed championship checkouts
// ────────────────────────────────────────────

describe('POST /api/webhook — abandoned or failed championship checkouts', () => {
    it.each(['checkout.session.expired', 'checkout.session.async_payment_failed'] as const)(
        'logs and returns 200 for %s (no DB change, user can retry)',
        async (eventType) => {
            mockConstructEvent.mockReturnValue(abandonedChampionshipEvent(eventType));

            const res = await webhookPost(webhookRequest(abandonedChampionshipEvent(eventType), 'valid-sig'));
            const data = await res.json();

            expect(res.status).toBe(200);
            expect(data.received).toBe(true);
            expect(mockSql).not.toHaveBeenCalled();
            expect(console.log).toHaveBeenCalled();
        }
    );
});
