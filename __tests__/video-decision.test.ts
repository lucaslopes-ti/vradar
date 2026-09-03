import { NextRequest } from 'next/server';
import { sql, getSql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME, hashPassword } from '@/lib/auth';
import { audit } from '@/lib/audit';
import {
    sendVideoApprovedEmail,
    sendVideoRejectedEmail,
    sendCaptainVideoUpdateEmail,
    sendBonusGrantedEmail,
} from '@/lib/team-emails';
import { POST as videoDecision } from '@/app/api/admin/championship/videos/[videoId]/decision/route';

// ── Mocks (hoisted by ts-jest, so they apply to the route import above) ──

jest.mock('@/lib/db', () => {
    const mockSql = jest.fn();
    const mockTransaction = jest.fn(async (queries: ReadonlyArray<unknown>) => {
        const results: unknown[] = [];
        for (const q of queries) results.push(await q);
        return results;
    });
    const mockDb = Object.assign(jest.fn(), { transaction: mockTransaction });
    return { sql: mockSql, getSql: jest.fn(() => mockDb), __esModule: true };
});

jest.mock('@/lib/auth', () => ({
    verifyAdminToken: jest.fn(() => true),
    ADMIN_COOKIE_NAME: 'vradar_admin_token',
    hashPassword: jest.fn(async () => 'unused-hash'),
    __esModule: true,
}));

jest.mock('@/lib/audit', () => ({
    audit: jest.fn(async () => {}),
    __esModule: true,
}));

jest.mock('@/lib/team-emails', () => ({
    sendVideoApprovedEmail: jest.fn(async () => {}),
    sendVideoRejectedEmail: jest.fn(async () => {}),
    sendCaptainVideoUpdateEmail: jest.fn(async () => {}),
    sendBonusGrantedEmail: jest.fn(async () => {}),
    getSetPasswordUrl: jest.fn(() => 'https://vradar.com.br/pt/redefinir-senha?token=x'),
    __esModule: true,
}));

// ── Test doubles ──

const mockSql = sql as unknown as jest.Mock;
const mockDb = getSql() as unknown as jest.Mock & { transaction: jest.Mock };
const mockVerifyAdminToken = verifyAdminToken as unknown as jest.Mock;
const mockHashPassword = hashPassword as unknown as jest.Mock;
const mockAudit = audit as unknown as jest.Mock;
const mockSendVideoApproved = sendVideoApprovedEmail as unknown as jest.Mock;
const mockSendVideoRejected = sendVideoRejectedEmail as unknown as jest.Mock;
const mockSendCaptainUpdate = sendCaptainVideoUpdateEmail as unknown as jest.Mock;
const mockSendBonusGranted = sendBonusGrantedEmail as unknown as jest.Mock;

function sqlText(call: unknown[]): string {
    return (call[0] as readonly string[]).join('?');
}

function videoRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        video_id: 7,
        video_status: 'pending',
        player_id: 10,
        team_id: 5,
        championship_id: 1,
        player_name: 'John Doe',
        player_email: 'player@test.com',
        team_name: 'Test Team',
        championship_name: 'VRadar Cup 2026',
        ...overrides,
    };
}

function captainRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return { full_name: 'Captain', email: 'cap@test.com', ...overrides };
}

function decisionRequest(action: 'approve' | 'reject', reason?: string): NextRequest {
    return new NextRequest('http://localhost/api/admin/championship/videos/7/decision', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            cookie: `${ADMIN_COOKIE_NAME}=anything`,
        },
        body: JSON.stringify({ action, reason }),
    });
}

/** Queues the DB chain for the approve-with-email flow (shadow account path). */
function queueApproveWithEmailFlow() {
    mockDb.mockResolvedValueOnce([videoRow()]); // tx[0] SELECT video + relations (first transaction)
    mockSql.mockResolvedValueOnce([captainRow()]); // SELECT captain
    mockSql.mockResolvedValueOnce([]); // SELECT existing users (none → shadow)
    mockSql.mockResolvedValueOnce([{ id: 50 }]); // INSERT users (shadow account)
    mockSql.mockResolvedValueOnce([]); // UPDATE users reset_token
    mockDb.mockResolvedValueOnce([{ id: 7 }]); // tx[0] UPDATE team_videos → approved
    mockDb.mockResolvedValueOnce([]); // tx[1] UPDATE team_players
    mockDb.mockResolvedValueOnce([]); // tx[2] INSERT vradar_bonuses
    mockSql.mockResolvedValueOnce([{ expires_at: new Date() }]); // SELECT bonus expiry
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockVerifyAdminToken.mockReturnValue(true);
    mockSql.mockResolvedValue([]);
    mockDb.mockResolvedValue([]);
});

afterEach(() => {
    jest.restoreAllMocks();
});

// ────────────────────────────────────────────
// POST /api/admin/championship/videos/[videoId]/decision
// ────────────────────────────────────────────

describe('POST /api/admin/championship/videos/[videoId]/decision — approve', () => {
    it('returns 401 without an admin cookie', async () => {
        const req = new NextRequest('http://localhost/api/admin/championship/videos/7/decision', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'approve' }),
        });

        const res = await videoDecision(req, { params: Promise.resolve({ videoId: '7' }) });
        expect(res.status).toBe(401);
        expect(mockSql).not.toHaveBeenCalled();
    });

    it('approves a video and creates a shadow account + bonus for a player with an email', async () => {
        queueApproveWithEmailFlow();

        const res = await videoDecision(decisionRequest('approve'), { params: Promise.resolve({ videoId: '7' }) });
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data).toMatchObject({ status: 'success', data: { approved: true, shadowAccountCreated: true } });
        expect(mockHashPassword).toHaveBeenCalledTimes(1);
        expect(mockSendVideoApproved).toHaveBeenCalledTimes(1);
        expect(mockSendBonusGranted).toHaveBeenCalledTimes(1);
        expect(mockSendCaptainUpdate).toHaveBeenCalledTimes(1);
        expect(mockAudit).toHaveBeenCalledTimes(1);
    });

    it('approves a legacy player WITHOUT an email without a 500 (no shadow account, no bonus, no player email)', async () => {
        mockDb.mockResolvedValueOnce([videoRow({ player_email: null })]); // tx[0] SELECT video + relations (first transaction)
        mockSql.mockResolvedValueOnce([captainRow()]); // SELECT captain
        mockDb.mockResolvedValueOnce([{ id: 7 }]); // tx[0] UPDATE team_videos → approved
        mockDb.mockResolvedValueOnce([]); // tx[1] UPDATE team_players
        mockSql.mockResolvedValueOnce([]); // SELECT bonus expiry (none)

        const res = await videoDecision(decisionRequest('approve'), { params: Promise.resolve({ videoId: '7' }) });
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data).toMatchObject({ status: 'success', data: { approved: true, shadowAccountCreated: false } });

        // The approve transaction only contained the video + player updates (no bonus).
        const txQueries = mockDb.transaction.mock.calls[1][0] as Array<unknown>;
        expect(txQueries).toHaveLength(2);

        // No user was created/updated and no bonus/player emails were attempted.
        for (const call of mockSql.mock.calls) {
            expect(sqlText(call)).not.toContain('INSERT INTO users');
            expect(sqlText(call)).not.toContain('UPDATE users');
            expect(sqlText(call)).not.toContain('INSERT INTO vradar_bonuses');
        }
        expect(mockHashPassword).not.toHaveBeenCalled();
        expect(mockSendVideoApproved).not.toHaveBeenCalled();
        expect(mockSendBonusGranted).not.toHaveBeenCalled();
        // The captain is still notified.
        expect(mockSendCaptainUpdate).toHaveBeenCalledTimes(1);
        expect(mockAudit).toHaveBeenCalledTimes(1);
    });

    it('reuses an existing user and does not create a shadow account', async () => {
        mockDb.mockResolvedValueOnce([videoRow()]); // tx[0] SELECT video + relations (first transaction)
        mockSql.mockResolvedValueOnce([captainRow()]); // SELECT captain
        mockSql.mockResolvedValueOnce([{ id: 50 }]); // SELECT existing users (already an account)
        mockDb.mockResolvedValueOnce([{ id: 7 }]); // tx[0] UPDATE team_videos
        mockDb.mockResolvedValueOnce([]); // tx[1] UPDATE team_players
        mockDb.mockResolvedValueOnce([]); // tx[2] INSERT vradar_bonuses
        mockSql.mockResolvedValueOnce([{ expires_at: new Date() }]); // SELECT bonus expiry

        const res = await videoDecision(decisionRequest('approve'), { params: Promise.resolve({ videoId: '7' }) });
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data).toMatchObject({ status: 'success', data: { approved: true, shadowAccountCreated: false } });
        expect(mockHashPassword).not.toHaveBeenCalled();
        expect(mockSendBonusGranted).not.toHaveBeenCalled();
        expect(mockSendVideoApproved).toHaveBeenCalledTimes(1);
    });

    it('grants the bonus expiring exactly at championship.ends_at (no +30 days)', async () => {
        queueApproveWithEmailFlow();

        await videoDecision(decisionRequest('approve'), { params: Promise.resolve({ videoId: '7' }) });

        const bonusCall = mockDb.mock.calls.find((call) =>
            sqlText(call).includes('INSERT INTO vradar_bonuses')
        );
        expect(bonusCall).toBeDefined();
        const bonusSql = sqlText(bonusCall!);
        // Expiry comes straight from the championship end date (fallback only when ends_at is NULL).
        expect(bonusSql).toContain("COALESCE(ends_at, created_at + INTERVAL '90 days')");
        // No extra days are added on top of ends_at.
        expect(bonusSql).not.toContain("+ INTERVAL '30 days'");
    });

    it('returns 409 when the video is no longer pending', async () => {
        mockDb.mockResolvedValueOnce([videoRow()]); // tx[0] SELECT video + relations (first transaction)
        mockSql.mockResolvedValueOnce([captainRow()]); // SELECT captain
        mockSql.mockResolvedValueOnce([{ id: 50 }]); // existing user
        mockDb.mockResolvedValueOnce([]); // tx[0] UPDATE team_videos matched 0 rows
        mockDb.mockResolvedValueOnce([]);
        mockDb.mockResolvedValueOnce([]);

        const res = await videoDecision(decisionRequest('approve'), { params: Promise.resolve({ videoId: '7' }) });
        const data = await res.json();

        expect(res.status).toBe(409);
        expect(data.message).toBe('Este vídeo não está mais pendente');
        expect(mockSendVideoApproved).not.toHaveBeenCalled();
    });
});

describe('POST /api/admin/championship/videos/[videoId]/decision — reject', () => {
    it('rejects a video, marks the player rejected and notifies the captain', async () => {
        mockDb.mockResolvedValueOnce([videoRow()]); // tx[0] SELECT video + relations
        mockDb.mockResolvedValueOnce([{ id: 7 }]); // tx[1] UPDATE team_videos → rejected
        mockDb.mockResolvedValueOnce([]); // tx[2] UPDATE team_players
        mockDb.mockResolvedValueOnce([]); // tx[3] UPDATE vradar_bonuses (revoke)
        mockSql.mockResolvedValueOnce([captainRow()]); // SELECT captain

        const res = await videoDecision(decisionRequest('reject', 'Voz inaudível'), { params: Promise.resolve({ videoId: '7' }) });
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data).toMatchObject({ status: 'success', data: { approved: false } });
        expect(mockSendVideoRejected).toHaveBeenCalledTimes(1);
        expect(mockSendCaptainUpdate).toHaveBeenCalledTimes(1);
        expect(mockAudit).toHaveBeenCalledTimes(1);
    });
});
