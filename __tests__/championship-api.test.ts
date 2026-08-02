import { NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { signToken, signAdminToken, AUTH_COOKIE_NAME, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { GET as getInfo } from '@/app/api/championship/info/route';
import { GET as listTeams } from '@/app/api/championship/teams/route';
import { GET as getTeamDetail } from '@/app/api/championship/teams/[teamId]/route';
import { GET as adminListTeams } from '@/app/api/admin/championship/teams/route';

// ── Mocks (hoisted by ts-jest, so they apply to the route imports above) ──

jest.mock('@/lib/db', () => {
    const mockSql = jest.fn();
    const mockGetSql = jest.fn(() => jest.fn());
    return { sql: mockSql, getSql: mockGetSql, __esModule: true };
});

// ── Test doubles ──

const mockSql = sql as unknown as jest.Mock;

process.env.JWT_SECRET = 'vradar-test-jwt-secret';

const captainToken = signToken({ userId: 1, email: 'cap@test.com' });
const adminToken = signAdminToken({ role: 'admin' });

function sqlText(call: unknown[]): string {
    return (call[0] as readonly string[]).join('?');
}

function championInfoRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        id: 1,
        slug: 'vradar-cup-2026',
        name: 'VRadar Cup 2026',
        description: 'Campeonato oficial de Valorant organizado pela VRadar.',
        starts_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        ends_at: null,
        registration_closes_at: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
        max_teams: 32,
        prize_pool: 'R$ 5.000',
        format: 'Eliminatória simples',
        rules_url: 'https://vradar.com.br/rules',
        registered_count: 5,
        ...overrides,
    };
}

function listTeamRow(id: number, name: string, tag: string): Record<string, unknown> {
    return {
        id,
        name,
        tag,
        logo_url: null,
        registered_at: new Date(),
        captain_name: 'John Doe',
        captain_nick: 'johndoe',
        captain_riot_id: 'johndoe#BR1',
        captain_rank: 'Diamond',
    };
}

function getWithCookie(url: string, cookieName?: string, token?: string): NextRequest {
    const headers: Record<string, string> = {};
    if (cookieName && token) headers.cookie = `${cookieName}=${token}`;
    return new NextRequest(url, { headers });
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
// GET /api/championship/info
// ────────────────────────────────────────────

describe('GET /api/championship/info', () => {
    it('returns the active championship with its registered_count', async () => {
        mockSql.mockResolvedValueOnce([championInfoRow()]);

        const res = await getInfo();
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.status).toBe('success');
        expect(data.championship.name).toBe('VRadar Cup 2026');
        expect(data.championship.id).toBe(1);
        expect(data.championship.max_teams).toBe(32);
        expect(data.championship.registered_count).toBe(5);
        expect(data.championship.format).toBe('Eliminatória simples');
    });

    it('returns 404 when there is no active championship', async () => {
        mockSql.mockResolvedValueOnce([]);

        const res = await getInfo();
        const data = await res.json();

        expect(res.status).toBe(404);
        expect(data.status).toBe('error');
    });

    it('includes a Cache-Control header for CDN caching', async () => {
        mockSql.mockResolvedValueOnce([championInfoRow()]);

        const res = await getInfo();

        expect(res.headers.get('Cache-Control')).toContain('public');
        expect(res.headers.get('Cache-Control')).toContain('s-maxage=60');
    });
});

// ────────────────────────────────────────────
// GET /api/championship/teams (public list)
// ────────────────────────────────────────────

describe('GET /api/championship/teams', () => {
    it('returns only approved + paid teams for anonymous users (default)', async () => {
        mockSql.mockResolvedValueOnce([{ id: 1 }]); // active championship lookup
        mockSql.mockResolvedValueOnce([listTeamRow(1, 'Alpha', 'ALP')]);

        const res = await listTeams(new NextRequest('http://localhost/api/championship/teams'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams).toHaveLength(1);
        expect(data.teams[0]).toMatchObject({
            id: 1,
            name: 'Alpha',
            tag: 'ALP',
            captain: { name: 'John Doe', riot_id: 'johndoe#BR1', rank: 'Diamond' },
        });
        // The list query restricts to approved + paid
        const listCall = mockSql.mock.calls[1];
        expect(sqlText(listCall)).toContain("t.status = 'approved'");
        expect(sqlText(listCall)).toContain("t.payment_status = 'paid'");
    });

    it('returns paid teams in any status with ?status=all', async () => {
        mockSql.mockResolvedValueOnce([{ id: 1 }]);
        mockSql.mockResolvedValueOnce([listTeamRow(2, 'Beta', 'BET')]);

        const res = await listTeams(new NextRequest('http://localhost/api/championship/teams?status=all'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams).toHaveLength(1);
        const listCall = mockSql.mock.calls[1];
        expect(sqlText(listCall)).toContain("t.payment_status = 'paid'");
        expect(sqlText(listCall)).not.toContain("t.status = 'approved'");
    });

    it('includes the authenticated user’s own team regardless of status', async () => {
        mockSql.mockResolvedValueOnce([{ id: 1 }]);
        mockSql.mockResolvedValueOnce([listTeamRow(3, 'Mine', 'MNE')]);

        const req = getWithCookie('http://localhost/api/championship/teams', AUTH_COOKIE_NAME, captainToken);
        const res = await listTeams(req);
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams).toHaveLength(1);
        const listCall = mockSql.mock.calls[1];
        expect(sqlText(listCall)).toContain('t.captain_user_id =');
    });

    it('returns an empty team list when there is no active championship', async () => {
        mockSql.mockResolvedValueOnce([]);

        const res = await listTeams(new NextRequest('http://localhost/api/championship/teams'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams).toEqual([]);
    });
});

// ────────────────────────────────────────────
// GET /api/admin/championship/teams
// ────────────────────────────────────────────

describe('GET /api/admin/championship/teams', () => {
    it('returns 401 without an admin cookie', async () => {
        const res = await adminListTeams(new NextRequest('http://localhost/api/admin/championship/teams'));
        expect(res.status).toBe(401);
    });

    it('returns 401 with a regular user cookie', async () => {
        const req = getWithCookie('http://localhost/api/admin/championship/teams', AUTH_COOKIE_NAME, captainToken);
        const res = await adminListTeams(req);
        expect(res.status).toBe(401);
    });

    it('returns all teams with their players for an admin', async () => {
        const teams = [
            {
                id: 1,
                championship_id: 1,
                championship_name: 'VRadar Cup 2026',
                captain_user_id: 1,
                name: 'Alpha',
                tag: 'ALP',
                logo_url: null,
                contact_email: 'cap@test.com',
                contact_discord: 'cap#1234',
                status: 'pending_approval',
                payment_status: 'paid',
                stripe_session_id: 'cs_1',
                stripe_payment_intent_id: 'pi_1',
                paid_at: new Date(),
                approved_at: null,
                rejected_reason: null,
                created_at: new Date(),
                updated_at: new Date(),
            },
        ];
        const players = [
            { id: 1, team_id: 1, role: 'captain', full_name: 'John Doe', valorant_nick: 'johndoe', riot_id: 'johndoe#BR1', rank: 'Diamond', email: 'cap@test.com' },
            { id: 2, team_id: 1, role: 'starter', full_name: 'Player One', valorant_nick: 'p1', riot_id: 'p1#BR1', rank: 'Gold', email: 'p1@test.com' },
        ];

        mockSql.mockResolvedValueOnce(teams);
        mockSql.mockResolvedValueOnce(players);

        const req = getWithCookie('http://localhost/api/admin/championship/teams', ADMIN_COOKIE_NAME, adminToken);
        const res = await adminListTeams(req);
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams).toHaveLength(1);
        expect(data.teams[0]).toMatchObject({
            id: 1,
            name: 'Alpha',
            tag: 'ALP',
            status: 'pending_approval',
            payment_status: 'paid',
            contact_email: 'cap@test.com',
        });
        expect(data.teams[0].players).toHaveLength(2);
        expect(data.teams[0].players[0].email).toBe('cap@test.com');
        expect(data.teams[0].captain.name).toBe('John Doe');
    });
});

// ────────────────────────────────────────────
// GET /api/championship/teams/[id]
// ────────────────────────────────────────────

describe('GET /api/championship/teams/[id]', () => {
    const approvedTeam = {
        id: 1,
        championship_id: 1,
        captain_user_id: 99,
        name: 'Test Team',
        tag: 'TST',
        logo_url: null,
        contact_email: 'cap@test.com',
        contact_discord: 'cap#1234',
        status: 'approved',
        payment_status: 'paid',
        created_at: new Date(),
    };

    it('returns team details for a valid, publicly visible team id', async () => {
        mockSql.mockResolvedValueOnce([approvedTeam]);
        mockSql.mockResolvedValueOnce([
            { id: 1, team_id: 1, role: 'captain', full_name: 'John Doe', valorant_nick: 'johndoe', riot_id: 'johndoe#BR1', rank: 'Diamond', email: 'cap@test.com' },
        ]);

        const res = await getTeamDetail(
            new NextRequest('http://localhost/api/championship/teams/1'),
            { params: Promise.resolve({ teamId: '1' }) }
        );
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.team.name).toBe('Test Team');
        expect(data.team.players).toHaveLength(1);
    });

    it('returns 404 for a non-numeric id', async () => {
        const res = await getTeamDetail(
            new NextRequest('http://localhost/api/championship/teams/abc'),
            { params: Promise.resolve({ teamId: 'abc' }) }
        );
        expect(res.status).toBe(404);
        expect(mockSql).not.toHaveBeenCalled();
    });

    it('returns 404 for a non-existent team id', async () => {
        mockSql.mockResolvedValueOnce([]);

        const res = await getTeamDetail(
            new NextRequest('http://localhost/api/championship/teams/99999'),
            { params: Promise.resolve({ teamId: '99999' }) }
        );
        expect(res.status).toBe(404);
    });
});
