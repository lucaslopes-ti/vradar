import {
    teamRegisterSchema,
    teamPlayerSchema,
    VALORANT_RANKS,
    adminChampionshipTeamDecisionSchema,
} from '@/lib/api-types';

// ── Helpers ──

function validPlayers(): Array<Record<string, unknown>> {
    return [
        { full_name: 'John Doe', valorant_nick: 'johndoe', riot_id: 'johndoe#BR1', rank: 'Diamond', role: 'captain', email: 'cap@test.com' },
        { full_name: 'Player One', valorant_nick: 'p1', riot_id: 'p1#BR1', rank: 'Gold', role: 'starter', email: 'p1@test.com' },
        { full_name: 'Player Two', valorant_nick: 'p2', riot_id: 'p2#BR1', rank: 'Silver', role: 'starter', email: 'p2@test.com' },
        { full_name: 'Player Three', valorant_nick: 'p3', riot_id: 'p3#BR1', rank: 'Platinum', role: 'starter', email: 'p3@test.com' },
        { full_name: 'Player Four', valorant_nick: 'p4', riot_id: 'p4#BR1', rank: 'Ascendant', role: 'starter', email: 'p4@test.com' },
    ];
}

function validBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        team_name: 'Test Team',
        team_tag: 'TST',
        contact_email: 'cap@test.com',
        contact_whatsapp: '5511999999999',
        players: validPlayers(),
        ...overrides,
    };
}

describe('teamRegisterSchema', () => {
    it('accepts a valid registration', () => {
        const result = teamRegisterSchema.safeParse(validBody());
        expect(result.success).toBe(true);
    });

    it('rejects missing team_name', () => {
        const body = validBody();
        delete body.team_name;
        const result = teamRegisterSchema.safeParse(body);
        expect(result.success).toBe(false);
    });

    it('rejects invalid contact_email', () => {
        const result = teamRegisterSchema.safeParse(validBody({ contact_email: 'not-an-email' }));
        expect(result.success).toBe(false);
    });

    it('rejects a too-short team_name', () => {
        const result = teamRegisterSchema.safeParse(validBody({ team_name: 'A' }));
        expect(result.success).toBe(false);
    });

    it('rejects a team_tag with non-alphanumeric characters', () => {
        const result = teamRegisterSchema.safeParse(validBody({ team_tag: 'TE@M' }));
        expect(result.success).toBe(false);
    });

    it('rejects a too-short team_tag', () => {
        const result = teamRegisterSchema.safeParse(validBody({ team_tag: 'T' }));
        expect(result.success).toBe(false);
    });

    it('rejects a too-long team_tag', () => {
        const result = teamRegisterSchema.safeParse(validBody({ team_tag: 'ABCDEFGHI' }));
        expect(result.success).toBe(false);
    });

    it.each([
        ['http://example.com/logo.png', 'http (non-HTTPS)'],
        ['data:text/html,<script>alert(1)</script>', 'data URL'],
        ['javascript:alert(1)', 'javascript URL'],
        ['file:///etc/passwd', 'file URL'],
    ])('rejects logo_url with scheme %s (%s)', (logoUrl) => {
        const result = teamRegisterSchema.safeParse(validBody({ logo_url: logoUrl }));
        expect(result.success).toBe(false);
    });

    it('accepts an HTTPS logo_url', () => {
        const result = teamRegisterSchema.safeParse(validBody({ logo_url: 'https://example.com/logo.png' }));
        expect(result.success).toBe(true);
    });

    it('accepts an empty string logo_url', () => {
        const result = teamRegisterSchema.safeParse(validBody({ logo_url: '' }));
        expect(result.success).toBe(true);
    });

    it('rejects an invalid rank', () => {
        const players = validPlayers();
        players[0] = { ...players[0], rank: 'Unranked' };
        const result = teamRegisterSchema.safeParse(validBody({ players }));
        expect(result.success).toBe(false);
    });

    it('rejects an invalid role', () => {
        const players = validPlayers();
        players[0] = { ...players[0], role: 'coach' };
        const result = teamRegisterSchema.safeParse(validBody({ players }));
        expect(result.success).toBe(false);
    });

    it('rejects a roster without a captain', () => {
        const players = validPlayers().map((p) => ({ ...p, role: 'starter' }));
        const result = teamRegisterSchema.safeParse(validBody({ players }));
        expect(result.success).toBe(false);
    });

    it('rejects a roster with two captains', () => {
        const players = validPlayers();
        players[0] = { ...players[0], role: 'captain' };
        players[1] = { ...players[1], role: 'captain' };
        players[2] = { ...players[2], role: 'starter' };
        const result = teamRegisterSchema.safeParse(validBody({ players: players.slice(0, 5) }));
        expect(result.success).toBe(false);
    });

    it('rejects a roster with only three starters', () => {
        const players = validPlayers();
        players[4] = { ...players[4], role: 'reserve' };
        const result = teamRegisterSchema.safeParse(validBody({ players: players.slice(0, 5) }));
        expect(result.success).toBe(false);
    });

    it('accepts a roster with two reserves (7 players total)', () => {
        const players = validPlayers();
        players.push(
            { full_name: 'Reserve One', valorant_nick: 'r1', riot_id: 'r1#BR1', rank: 'Iron', role: 'reserve', email: 'r1@test.com' },
            { full_name: 'Reserve Two', valorant_nick: 'r2', riot_id: 'r2#BR1', rank: 'Iron', role: 'reserve', email: 'r2@test.com' }
        );
        const result = teamRegisterSchema.safeParse(validBody({ players }));
        expect(result.success).toBe(true);
    });

    it('rejects a roster with 8 players', () => {
        const players = validPlayers();
        players.push(
            { full_name: 'Reserve One', valorant_nick: 'r1', riot_id: 'r1#BR1', rank: 'Iron', role: 'reserve', email: 'r1@test.com' },
            { full_name: 'Reserve Two', valorant_nick: 'r2', riot_id: 'r2#BR1', rank: 'Iron', role: 'reserve', email: 'r2@test.com' },
            { full_name: 'Reserve Three', valorant_nick: 'r3', riot_id: 'r3#BR1', rank: 'Iron', role: 'reserve', email: 'r3@test.com' }
        );
        const result = teamRegisterSchema.safeParse(validBody({ players }));
        expect(result.success).toBe(false);
    });

    it('rejects a roster with five starters (exactly 4 starters required)', () => {
        const players = validPlayers();
        players.push(
            { full_name: 'Extra Starter', valorant_nick: 's5', riot_id: 's5#BR1', rank: 'Iron', role: 'starter', email: 's5@test.com' }
        );
        const result = teamRegisterSchema.safeParse(validBody({ players }));
        expect(result.success).toBe(false);
    });

    it('rejects a roster where any player is missing an email', () => {
        const players = validPlayers();
        delete (players[3] as Record<string, unknown>).email;
        const result = teamRegisterSchema.safeParse(validBody({ players }));
        expect(result.success).toBe(false);
    });

    it('defaults locale to pt when omitted', () => {
        const result = teamRegisterSchema.safeParse(validBody());
        expect(result.success).toBe(true);
        if (!result.success) return;
        expect(result.data.locale).toBe('pt');
    });

    it('keeps an explicit en locale', () => {
        const result = teamRegisterSchema.safeParse(validBody({ locale: 'en' }));
        expect(result.success).toBe(true);
        if (!result.success) return;
        expect(result.data.locale).toBe('en');
    });
});

describe('teamPlayerSchema', () => {
    it('accepts a valid player', () => {
        const result = teamPlayerSchema.safeParse({
            full_name: 'John Doe',
            valorant_nick: 'johndoe',
            riot_id: 'johndoe#BR1',
            rank: 'Diamond',
            role: 'starter',
            email: 'p1@test.com',
        });
        expect(result.success).toBe(true);
    });

    it('rejects an empty full_name', () => {
        const result = teamPlayerSchema.safeParse({
            full_name: '',
            valorant_nick: 'johndoe',
            riot_id: 'johndoe#BR1',
            rank: 'Diamond',
            role: 'starter',
        });
        expect(result.success).toBe(false);
    });

    it('rejects an empty valorant_nick', () => {
        const result = teamPlayerSchema.safeParse({
            full_name: 'John Doe',
            valorant_nick: '',
            riot_id: 'johndoe#BR1',
            rank: 'Diamond',
            role: 'starter',
        });
        expect(result.success).toBe(false);
    });

    it('rejects an invalid email when one is provided', () => {
        const result = teamPlayerSchema.safeParse({
            full_name: 'John Doe',
            valorant_nick: 'johndoe',
            riot_id: 'johndoe#BR1',
            rank: 'Diamond',
            role: 'starter',
            email: 'not-an-email',
        });
        expect(result.success).toBe(false);
    });

    it('rejects a missing email (email is mandatory for every player)', () => {
        const result = teamPlayerSchema.safeParse({
            full_name: 'John Doe',
            valorant_nick: 'johndoe',
            riot_id: 'johndoe#BR1',
            rank: 'Diamond',
            role: 'starter',
        });
        expect(result.success).toBe(false);
    });

    it('rejects an invalid rank', () => {
        const result = teamPlayerSchema.safeParse({
            full_name: 'John Doe',
            valorant_nick: 'johndoe',
            riot_id: 'johndoe#BR1',
            rank: 'Unranked',
            role: 'starter',
        });
        expect(result.success).toBe(false);
    });

    it('rejects an invalid role', () => {
        const result = teamPlayerSchema.safeParse({
            full_name: 'John Doe',
            valorant_nick: 'johndoe',
            riot_id: 'johndoe#BR1',
            rank: 'Diamond',
            role: 'coach',
        });
        expect(result.success).toBe(false);
    });
});

describe('VALORANT_RANKS', () => {
    it('contains all 9 Valorant ranks', () => {
        expect(VALORANT_RANKS).toHaveLength(9);
        expect([...VALORANT_RANKS]).toEqual([
            'Iron',
            'Bronze',
            'Silver',
            'Gold',
            'Platinum',
            'Diamond',
            'Ascendant',
            'Immortal',
            'Radiant',
        ]);
    });
});

describe('adminChampionshipTeamDecisionSchema', () => {
    it('accepts approve', () => {
        const result = adminChampionshipTeamDecisionSchema.safeParse({ action: 'approve' });
        expect(result.success).toBe(true);
    });

    it('accepts reject with a reason', () => {
        const result = adminChampionshipTeamDecisionSchema.safeParse({ action: 'reject', reason: 'Documentação incompleta' });
        expect(result.success).toBe(true);
    });

    it('accepts disqualify', () => {
        const result = adminChampionshipTeamDecisionSchema.safeParse({ action: 'disqualify' });
        expect(result.success).toBe(true);
    });

    it('rejects an invalid action', () => {
        const result = adminChampionshipTeamDecisionSchema.safeParse({ action: 'ban' });
        expect(result.success).toBe(false);
    });

    it('rejects a reason longer than 500 characters', () => {
        const result = adminChampionshipTeamDecisionSchema.safeParse({
            action: 'reject',
            reason: 'x'.repeat(501),
        });
        expect(result.success).toBe(false);
    });
});
