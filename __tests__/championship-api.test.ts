import { NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { signToken, signAdminToken, AUTH_COOKIE_NAME, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { GET as getInfo } from '@/app/api/championship/info/route';
import { GET as listTeams } from '@/app/api/championship/teams/route';
import { GET as getTeamDetail } from '@/app/api/championship/teams/[teamId]/route';
import { GET as getMyTeam } from '@/app/api/championship/team/route';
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

function adminTeamsRequest(query = ''): NextRequest {
    return getWithCookie(`http://localhost/api/admin/championship/teams${query}`, ADMIN_COOKIE_NAME, adminToken);
}

function adminTeamRow(id: number, overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        id,
        championship_id: 1,
        championship_name: 'VRadar Cup 2026',
        captain_user_id: id,
        name: `Team ${id}`,
        tag: `T${id}`,
        logo_url: null,
        contact_email: `cap${id}@test.com`,
        contact_discord: null,
        status: 'pending_approval',
        payment_status: 'paid',
        stripe_session_id: null,
        stripe_payment_intent_id: null,
        mp_preference_id: null,
        mp_payment_id: null,
        amount_paid_cents: null,
        amount_paid_currency: 'brl',
        paid_at: null,
        approved_at: null,
        rejected_reason: null,
        created_at: new Date(),
        updated_at: new Date(),
        ...overrides,
    };
}

function adminPlayerRow(teamId: number, id: number, role: string, email?: string): Record<string, unknown> {
    return {
        id,
        team_id: teamId,
        role,
        full_name: `Player ${id}`,
        valorant_nick: `p${id}`,
        riot_id: `p${id}#BR1`,
        rank: 'Diamond',
        email: email ?? `p${id}@test.com`,
    };
}

function completeRoster(teamId: number): Array<Record<string, unknown>> {
    return [
        adminPlayerRow(teamId, 1, 'captain'),
        adminPlayerRow(teamId, 2, 'starter'),
        adminPlayerRow(teamId, 3, 'starter'),
        adminPlayerRow(teamId, 4, 'starter'),
        adminPlayerRow(teamId, 5, 'starter'),
    ];
}

/** Queues the 3-query admin chain: teams, players, videos. */
function queueAdminTeams(
    teams: Array<Record<string, unknown>>,
    players: Array<Record<string, unknown>> = [],
    videos: Array<Record<string, unknown>> = []
) {
    mockSql.mockResolvedValueOnce(teams);
    mockSql.mockResolvedValueOnce(players);
    mockSql.mockResolvedValueOnce(videos);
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

    it('never exposes paid-but-rejected/disqualified teams via ?status=all (approved + paid only)', async () => {
        mockSql.mockResolvedValueOnce([{ id: 1 }]);
        mockSql.mockResolvedValueOnce([listTeamRow(2, 'Beta', 'BET')]);

        const res = await listTeams(new NextRequest('http://localhost/api/championship/teams?status=all'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams).toHaveLength(1);
        const listCall = mockSql.mock.calls[1];
        // The anonymous branch is always restricted to approved + paid, so a paid
        // but rejected/disqualified team can never leak through ?status=all.
        expect(sqlText(listCall)).toContain("t.status = 'approved'");
        expect(sqlText(listCall)).toContain("t.payment_status = 'paid'");
        expect(sqlText(listCall)).not.toContain('t.captain_user_id');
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
        const videos = [
            { team_id: 1, status: 'approved' },
            { team_id: 1, status: 'pending' },
        ];

        mockSql.mockResolvedValueOnce(teams);
        mockSql.mockResolvedValueOnce(players);
        mockSql.mockResolvedValueOnce(videos);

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
        // Derived registration metrics
        expect(data.teams[0].registration_complete).toBe(false);
        expect(data.teams[0].player_count).toBe(2);
        expect(data.teams[0].captain_count).toBe(1);
        expect(data.teams[0].starter_count).toBe(1);
        expect(data.teams[0].missing_email_count).toBe(0);
        // Video counts (approved / total non-deleted)
        expect(data.teams[0].approved_video_count).toBe(1);
        expect(data.teams[0].total_video_count).toBe(2);
        // Summary counters
        expect(data.summary.total).toBe(1);
        expect(data.summary.status).toMatchObject({ pending_approval: 1, approved: 0, rejected: 0, disqualified: 0, pending_payment: 0 });
        expect(data.summary.payment_status).toMatchObject({ paid: 1, pending: 0 });
        expect(data.summary.registration).toMatchObject({ complete: 0, incomplete: 1 });
    });
});

// ────────────────────────────────────────────
// GET /api/admin/championship/teams — filters & summary
// ────────────────────────────────────────────

describe('GET /api/admin/championship/teams — filters & summary', () => {
    it('rejects an invalid status filter with 400 and runs no query', async () => {
        const res = await adminListTeams(adminTeamsRequest('?status=bogus'));
        const data = await res.json();

        expect(res.status).toBe(400);
        expect(data.status).toBe('error');
        expect(mockSql).not.toHaveBeenCalled();
    });

    it('rejects an invalid payment_status filter with 400 and runs no query', async () => {
        const res = await adminListTeams(adminTeamsRequest('?payment_status=refunded'));
        expect(res.status).toBe(400);
        expect(mockSql).not.toHaveBeenCalled();
    });

    it('rejects an invalid registration filter with 400 and runs no query', async () => {
        const res = await adminListTeams(adminTeamsRequest('?registration=maybe'));
        expect(res.status).toBe(400);
        expect(mockSql).not.toHaveBeenCalled();
    });

    it('filters teams by status', async () => {
        queueAdminTeams([
            adminTeamRow(1, { status: 'approved' }),
            adminTeamRow(2, { status: 'rejected' }),
            adminTeamRow(3, { status: 'disqualified' }),
        ]);

        const res = await adminListTeams(adminTeamsRequest('?status=approved'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams.map((t: Record<string, unknown>) => t.id)).toEqual([1]);
        // Summary still counts the full dataset (tab badges stay stable).
        expect(data.summary.total).toBe(3);
        expect(data.summary.status).toMatchObject({ approved: 1, rejected: 1, disqualified: 1 });
    });

    it('filters teams by payment_status', async () => {
        queueAdminTeams([
            adminTeamRow(1, { payment_status: 'paid' }),
            adminTeamRow(2, { payment_status: 'pending' }),
        ]);

        const res = await adminListTeams(adminTeamsRequest('?payment_status=pending'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams.map((t: Record<string, unknown>) => t.id)).toEqual([2]);
        expect(data.summary.payment_status).toMatchObject({ paid: 1, pending: 1 });
    });

    it('filters teams by complete registration', async () => {
        // Team 1 has a full roster, team 2 only 2 players → incomplete.
        queueAdminTeams(
            [adminTeamRow(1), adminTeamRow(2)],
            [...completeRoster(1), ...completeRoster(2).slice(0, 2)]
        );

        const res = await adminListTeams(adminTeamsRequest('?registration=complete'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams.map((t: Record<string, unknown>) => t.id)).toEqual([1]);
    });

    it('filters teams by incomplete registration', async () => {
        queueAdminTeams(
            [adminTeamRow(1), adminTeamRow(2)],
            [...completeRoster(1), ...completeRoster(2).slice(0, 2)]
        );

        const res = await adminListTeams(adminTeamsRequest('?registration=incomplete'));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams.map((t: Record<string, unknown>) => t.id)).toEqual([2]);
    });

    it('filters teams by q across name, tag and contact_email', async () => {
        const teams = [
            adminTeamRow(1, { name: 'Alpha', tag: 'ALP', contact_email: 'a@test.com' }),
            adminTeamRow(2, { name: 'Beta', tag: 'BET', contact_email: 'b@test.com' }),
        ];

        queueAdminTeams(teams);
        let res = await adminListTeams(adminTeamsRequest('?q=alpha'));
        let data = await res.json();
        expect(data.teams.map((t: Record<string, unknown>) => t.id)).toEqual([1]);

        queueAdminTeams(teams);
        res = await adminListTeams(adminTeamsRequest('?q=BET'));
        data = await res.json();
        expect(data.teams.map((t: Record<string, unknown>) => t.id)).toEqual([2]);

        queueAdminTeams(teams);
        res = await adminListTeams(adminTeamsRequest('?q=b@test.com'));
        data = await res.json();
        expect(data.teams.map((t: Record<string, unknown>) => t.id)).toEqual([2]);
    });

    it('returns registration metrics and video counts per team', async () => {
        queueAdminTeams(
            [adminTeamRow(1)],
            completeRoster(1),
            [
                { team_id: 1, status: 'approved' },
                { team_id: 1, status: 'approved' },
                { team_id: 1, status: 'pending' },
            ]
        );

        const res = await adminListTeams(adminTeamsRequest(''));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams[0]).toMatchObject({
            registration_complete: true,
            player_count: 5,
            captain_count: 1,
            starter_count: 4,
            missing_email_count: 0,
            approved_video_count: 2,
            total_video_count: 3,
        });
        expect(data.summary.registration).toMatchObject({ complete: 1, incomplete: 0 });
    });

    it('returns an empty summary when there are no teams', async () => {
        mockSql.mockResolvedValueOnce([]); // teams

        const res = await adminListTeams(adminTeamsRequest(''));
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.teams).toEqual([]);
        expect(data.summary).toMatchObject({ total: 0 });
        expect(data.summary.status).toMatchObject({ approved: 0, rejected: 0 });
    });
});

// ────────────────────────────────────────────
// GET /api/championship/team (captain dashboard)
// ────────────────────────────────────────────

describe('GET /api/championship/team', () => {
    const activeChamp = {
        id: 1,
        name: 'VRadar Cup 2026',
        ends_at: null,
        registration_closes_at: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
        inscription_fee_cents: 5000,
        is_active: true,
        created_at: new Date(),
    };

    function myTeamRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
        return {
            id: 1,
            championship_id: 1,
            captain_user_id: 1,
            name: 'My Team',
            tag: 'MYT',
            logo_url: null,
            contact_email: 'cap@test.com',
            contact_discord: 'cap#1234',
            status: 'approved',
            payment_status: 'paid',
            amount_paid_cents: 5000,
            amount_paid_currency: 'brl',
            paid_at: new Date(),
            created_at: new Date(),
            ...overrides,
        };
    }

    function approvedPlayers(): Array<Record<string, unknown>> {
        return [
            { id: 1, team_id: 1, role: 'captain', full_name: 'John Doe', valorant_nick: 'johndoe', riot_id: 'johndoe#BR1', rank: 'Diamond', email: 'cap@test.com', video_status: 'approved', validated_at: new Date() },
            { id: 2, team_id: 1, role: 'starter', full_name: 'Player One', valorant_nick: 'p1', riot_id: 'p1#BR1', rank: 'Gold', email: 'p1@test.com', video_status: 'approved', validated_at: new Date() },
            { id: 3, team_id: 1, role: 'starter', full_name: 'Player Two', valorant_nick: 'p2', riot_id: 'p2#BR1', rank: 'Silver', email: 'p2@test.com', video_status: 'approved', validated_at: new Date() },
            { id: 4, team_id: 1, role: 'starter', full_name: 'Player Three', valorant_nick: 'p3', riot_id: 'p3#BR1', rank: 'Platinum', email: 'p3@test.com', video_status: 'approved', validated_at: new Date() },
            { id: 5, team_id: 1, role: 'starter', full_name: 'Player Four', valorant_nick: 'p4', riot_id: 'p4#BR1', rank: 'Ascendant', email: 'p4@test.com', video_status: 'approved', validated_at: new Date() },
        ];
    }

    function approvedVideos(): Array<Record<string, unknown>> {
        return approvedPlayers().map((p) => ({
            id: Number(p.id),
            player_id: p.id,
            status: 'approved',
            expires_at: null,
            rejection_reason: null,
        }));
    }

    /** Queues the 4-query team chain: championship, team, players, videos. */
    function queueTeamDetail(
        team: Record<string, unknown>,
        playerRows: Array<Record<string, unknown>>,
        videoRows: Array<Record<string, unknown>>
    ) {
        mockSql.mockResolvedValueOnce([activeChamp]);
        mockSql.mockResolvedValueOnce([team]);
        mockSql.mockResolvedValueOnce(playerRows);
        mockSql.mockResolvedValueOnce(videoRows);
    }

    function teamRequest(): NextRequest {
        return getWithCookie('http://localhost/api/championship/team', AUTH_COOKIE_NAME, captainToken);
    }

    it('returns 401 without an auth cookie', async () => {
        const res = await getMyTeam(new NextRequest('http://localhost/api/championship/team'));
        expect(res.status).toBe(401);
        expect(mockSql).not.toHaveBeenCalled();
    });

    it('returns registration_complete, counts and all_validated for an approved + paid team', async () => {
        queueTeamDetail(myTeamRow(), approvedPlayers(), approvedVideos());

        const res = await getMyTeam(teamRequest());
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.team).toMatchObject({
            registration_complete: true,
            player_count: 5,
            captain_count: 1,
            starter_count: 4,
            missing_email_count: 0,
            approved_video_count: 5,
            total_video_count: 5,
        });
        expect(data.all_validated).toBe(true);
    });

    it('marks an incomplete roster as registration_complete=false (missing email)', async () => {
        const players = approvedPlayers();
        (players[2] as Record<string, unknown>).email = ''; // email é obrigatório
        queueTeamDetail(myTeamRow(), players, approvedVideos());

        const res = await getMyTeam(teamRequest());
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.team.registration_complete).toBe(false);
        expect(data.team.missing_email_count).toBe(1);
        expect(data.team.player_count).toBe(5);
    });

    it('keeps all_validated=false before approval even when every video is approved', async () => {
        queueTeamDetail(
            myTeamRow({ status: 'pending_approval', payment_status: 'paid' }),
            approvedPlayers(),
            approvedVideos()
        );

        const res = await getMyTeam(teamRequest());
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.team.status).toBe('pending_approval');
        expect(data.all_validated).toBe(false);
    });

    it('keeps all_validated=false while payment is pending even when the team is approved', async () => {
        queueTeamDetail(
            myTeamRow({ status: 'approved', payment_status: 'pending' }),
            approvedPlayers(),
            approvedVideos()
        );

        const res = await getMyTeam(teamRequest());
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.team.payment_status).toBe('pending');
        expect(data.all_validated).toBe(false);
    });

    it('keeps all_validated=false when any player video is still missing', async () => {
        const players = approvedPlayers();
        (players[4] as Record<string, unknown>).video_status = 'missing';
        queueTeamDetail(myTeamRow(), players, approvedVideos());

        const res = await getMyTeam(teamRequest());
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.all_validated).toBe(false);
        expect(data.team.registration_complete).toBe(true);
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
