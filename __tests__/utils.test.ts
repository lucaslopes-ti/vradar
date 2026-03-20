import { generateVerificationCode, isValidEmail, detectLocale } from '@/lib/utils';

describe('generateVerificationCode', () => {
    it('should return a 6-digit string', () => {
        const code = generateVerificationCode();
        expect(code).toMatch(/^\d{6}$/);
    });

    it('should return a number between 100000 and 999999', () => {
        for (let i = 0; i < 100; i++) {
            const code = parseInt(generateVerificationCode());
            expect(code).toBeGreaterThanOrEqual(100000);
            expect(code).toBeLessThanOrEqual(999999);
        }
    });
});

describe('isValidEmail', () => {
    it('should accept valid emails', () => {
        expect(isValidEmail('user@example.com')).toBe(true);
        expect(isValidEmail('test.user@domain.co')).toBe(true);
        expect(isValidEmail('a@b.c')).toBe(true);
    });

    it('should reject invalid emails', () => {
        expect(isValidEmail('')).toBe(false);
        expect(isValidEmail('not-an-email')).toBe(false);
        expect(isValidEmail('@no-user.com')).toBe(false);
        expect(isValidEmail('no-domain@')).toBe(false);
        expect(isValidEmail('spaces in@email.com')).toBe(false);
    });
});

describe('detectLocale', () => {
    function makeRequest(headers: Record<string, string>): Request {
        return {
            headers: {
                get: (key: string) => headers[key.toLowerCase()] || null,
            },
        } as unknown as Request;
    }

    it('should detect PT from referer', () => {
        const req = makeRequest({ referer: 'https://vradar.com.br/pt/login' });
        expect(detectLocale(req)).toBe('pt');
    });

    it('should detect EN from referer', () => {
        const req = makeRequest({ referer: 'https://vradar.com.br/en/login' });
        expect(detectLocale(req)).toBe('en');
    });

    it('should detect EN from Accept-Language', () => {
        const req = makeRequest({ 'accept-language': 'en-US,en;q=0.9' });
        expect(detectLocale(req)).toBe('en');
    });

    it('should default to PT', () => {
        const req = makeRequest({});
        expect(detectLocale(req)).toBe('pt');
    });
});
