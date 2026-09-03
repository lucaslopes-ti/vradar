import { getResend } from '@/lib/email';
import { sendVideoApprovedEmail, sendBonusGrantedEmail } from '@/lib/team-emails';

// ── Mock Resend so we can capture the rendered HTML without sending ──

jest.mock('@/lib/email', () => {
    const send = jest.fn(async () => ({}));
    return {
        getResend: jest.fn(() => ({ emails: { send } })),
        EMAIL_FROM: 'VRadar <noreply@vradar.com.br>',
        __esModule: true,
    };
});

const mockSend = (getResend() as unknown as { emails: { send: jest.Mock } }).emails.send;

beforeEach(() => {
    mockSend.mockClear();
});

// ────────────────────────────────────────────
// Premium benefit ends with the tournament — emails must not promise
// access after it, only that Premium is valid during the tournament.
// ────────────────────────────────────────────

describe('sendVideoApprovedEmail', () => {
    it('PT: says Premium is valid during the tournament', async () => {
        await sendVideoApprovedEmail(
            'player@test.com',
            'João',
            'VRadar Cup 2026',
            new Date('2026-12-31'),
            'pt'
        );

        expect(mockSend).toHaveBeenCalledTimes(1);
        const html = mockSend.mock.calls[0][0].html as string;
        expect(html).toContain('válido durante o torneio');
        expect(html).not.toContain('está liberado até');
    });

    it('EN: says Premium is valid for the duration of the tournament', async () => {
        await sendVideoApprovedEmail(
            'player@test.com',
            'John',
            'VRadar Cup 2026',
            new Date('2026-12-31'),
            'en'
        );

        expect(mockSend).toHaveBeenCalledTimes(1);
        const html = mockSend.mock.calls[0][0].html as string;
        expect(html).toContain('valid for the duration of the tournament');
        expect(html).not.toContain('unlocked until');
    });
});

describe('sendBonusGrantedEmail', () => {
    it('PT: says Premium is valid during the tournament', async () => {
        await sendBonusGrantedEmail(
            'player@test.com',
            'João',
            'VRadar Cup 2026',
            new Date('2026-12-31'),
            'https://vradar.com.br/pt/redefinir-senha?token=x',
            'pt'
        );

        expect(mockSend).toHaveBeenCalledTimes(1);
        const html = mockSend.mock.calls[0][0].html as string;
        expect(html).toContain('válido durante o torneio');
        expect(html).not.toContain('estará ativo até');
    });

    it('EN: says Premium is valid for the duration of the tournament', async () => {
        await sendBonusGrantedEmail(
            'player@test.com',
            'John',
            'VRadar Cup 2026',
            new Date('2026-12-31'),
            'https://vradar.com.br/en/redefinir-senha?token=x',
            'en'
        );

        expect(mockSend).toHaveBeenCalledTimes(1);
        const html = mockSend.mock.calls[0][0].html as string;
        expect(html).toContain('valid for the duration of the tournament');
        expect(html).not.toContain('active until');
    });
});