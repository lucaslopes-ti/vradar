import { NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { getStripe } from '@/lib/stripe';
import { signToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { POST as verifyPayment } from '@/app/api/verify-payment/route';

// ── Mocks (hoisted by ts-jest, so they apply to the route import above) ──

jest.mock('@/lib/db', () => {
    const mockSql = jest.fn();
    const mockGetSql = jest.fn(() => jest.fn());
    return { sql: mockSql, getSql: mockGetSql, __esModule: true };
});

jest.mock('@/lib/stripe', () => {
    const mockRetrieve = jest.fn();
    return {
        getStripe: jest.fn(() => ({
            checkout: { sessions: { retrieve: mockRetrieve } },
        })),
        __esModule: true,
    };
});

// ── Test doubles ──

const mockSql = sql as unknown as jest.Mock;
const mockRetrieve = (getStripe() as unknown as {
    checkout: { sessions: { retrieve: jest.Mock } };
}).checkout.sessions.retrieve;

process.env.JWT_SECRET = 'vradar-test-jwt-secret';

const captainToken = signToken({ userId: 1, email: 'cap@test.com' });

function sqlText(call: unknown[]): string {
    return (call[0] as readonly string[]).join('?');
}

function verifyRequest(token: string | undefined, sessionId: string): NextRequest {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.cookie = `${AUTH_COOKIE_NAME}=${token}`;
    return new NextRequest('http://localhost/api/verify-payment', {
        method: 'POST',
        headers,
        body: JSON.stringify({ session_id: sessionId }),
    });
}

function licenseSession(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        id: 'cs_license_123',
        payment_status: 'paid',
        customer: 'cus_123',
        metadata: { type: 'product_license', userId: '1', email: 'cap@test.com' },
        ...overrides,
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
// POST /api/verify-payment — product_license confirmation
// ────────────────────────────────────────────

describe('POST /api/verify-payment — product_license confirmation', () => {
    it('returns 401 without an auth cookie', async () => {
        const res = await verifyPayment(verifyRequest(undefined, 'cs_license_123'));
        expect(res.status).toBe(401);
        expect(mockRetrieve).not.toHaveBeenCalled();
        expect(mockSql).not.toHaveBeenCalled();
    });

    it('confirms the payment and updates the user for the owner’s paid product_license session', async () => {
        mockRetrieve.mockResolvedValueOnce(licenseSession());

        const res = await verifyPayment(verifyRequest(captainToken, 'cs_license_123'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data).toEqual({ status: 'success', paid: true });

        expect(mockRetrieve).toHaveBeenCalledWith('cs_license_123');
        expect(mockSql).toHaveBeenCalledTimes(1);
        const updateCall = mockSql.mock.calls[0];
        expect(sqlText(updateCall)).toContain('UPDATE users');
        // Params: [customerId, session_id, userId]
        expect(updateCall[1]).toBe('cus_123');
        expect(updateCall[2]).toBe('cs_license_123');
        expect(updateCall[3]).toBe(1);
    });

    it('returns 403 without an UPDATE for another user’s product_license session', async () => {
        mockRetrieve.mockResolvedValueOnce(licenseSession({
            metadata: { type: 'product_license', userId: '2', email: 'other@test.com' },
        }));

        const res = await verifyPayment(verifyRequest(captainToken, 'cs_license_123'));
        const data = await res.json();

        expect(res.status).toBe(403);
        expect(data.message).toBe('Sessão de pagamento inválida');
        expect(mockSql).not.toHaveBeenCalled();
    });

    it('returns 403 without an UPDATE for a championship_team session', async () => {
        mockRetrieve.mockResolvedValueOnce(licenseSession({
            metadata: { type: 'championship_team', teamId: '5', championshipId: '1', userId: '1' },
        }));

        const res = await verifyPayment(verifyRequest(captainToken, 'cs_license_123'));
        const data = await res.json();

        expect(res.status).toBe(403);
        expect(data.message).toBe('Sessão de pagamento inválida');
        expect(mockSql).not.toHaveBeenCalled();
    });

    it('returns pending without an UPDATE when the session is not paid yet', async () => {
        mockRetrieve.mockResolvedValueOnce(licenseSession({ payment_status: 'unpaid' }));

        const res = await verifyPayment(verifyRequest(captainToken, 'cs_license_123'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data).toEqual({ status: 'pending', paid: false });
        expect(mockSql).not.toHaveBeenCalled();
    });
});
