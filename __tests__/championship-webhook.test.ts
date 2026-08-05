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

function completedProductLicenseEvent(): Record<string, unknown> {
    return {
        type: 'checkout.session.completed',
        data: {
            object: {
                id: 'cs_user_123',
                customer: 'cus_user_789',
                payment_intent: 'pi_user_456',
                metadata: { type: 'product_license', userId: '1', email: 'user@test.com' },
            },
        },
    };
}

function nonCompletedEvent(type: string): Record<string, unknown> {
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
// Championship team sessions are ignored here (paid via Mercado Pago)
// ────────────────────────────────────────────

describe('POST /api/webhook — championship_team sessions are ignored (Mercado Pago only)', () => {
    it('ignores a completed championship_team session without UPDATE or email', async () => {
        mockConstructEvent.mockReturnValue(completedChampionshipEvent('5'));

        const res = await webhookPost(webhookRequest(completedChampionshipEvent('5'), 'valid-sig'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.received).toBe(true);
        // This Stripe webhook never marks championship_team rows as paid — that is
        // handled exclusively by /api/webhook/mercadopago.
        expect(mockSql).not.toHaveBeenCalled();
        expect(mockSendEmail).not.toHaveBeenCalled();
        expect(console.log).toHaveBeenCalled();
    });

    it('logs and returns 200 when the championship_team session is missing the teamId metadata', async () => {
        mockConstructEvent.mockReturnValue(completedChampionshipEvent());

        const res = await webhookPost(webhookRequest(completedChampionshipEvent(), 'valid-sig'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.received).toBe(true);
        expect(mockSql).not.toHaveBeenCalled();
        expect(mockSendEmail).not.toHaveBeenCalled();
    });

    it('logs and returns 200 when the championship_team session has an invalid teamId', async () => {
        mockConstructEvent.mockReturnValue(completedChampionshipEvent('abc'));

        const res = await webhookPost(webhookRequest(completedChampionshipEvent('abc'), 'valid-sig'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.received).toBe(true);
        expect(mockSql).not.toHaveBeenCalled();
        expect(mockSendEmail).not.toHaveBeenCalled();
    });
});

// ────────────────────────────────────────────
// Product license (Stripe) payment flow
// ────────────────────────────────────────────

describe('POST /api/webhook — product license payment flow', () => {
    it('updates the user and notifies support for a product_license session', async () => {
        mockConstructEvent.mockReturnValue(completedProductLicenseEvent());

        const res = await webhookPost(webhookRequest(completedProductLicenseEvent(), 'valid-sig'));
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
// Other Stripe event types are acknowledged without side effects
// ────────────────────────────────────────────

describe('POST /api/webhook — non-completed events are acknowledged without side effects', () => {
    it.each(['checkout.session.expired', 'checkout.session.async_payment_failed', 'charge.refunded'])(
        'returns 200 for %s (no DB change, no email)',
        async (eventType) => {
            mockConstructEvent.mockReturnValue(nonCompletedEvent(eventType));

            const res = await webhookPost(webhookRequest(nonCompletedEvent(eventType), 'valid-sig'));
            const data = await res.json();

            expect(res.status).toBe(200);
            expect(data.received).toBe(true);
            expect(mockSql).not.toHaveBeenCalled();
            expect(mockSendEmail).not.toHaveBeenCalled();
        }
    );
});
