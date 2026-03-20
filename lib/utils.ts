/**
 * Generate a 6-digit verification code.
 */
export function generateVerificationCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Validate email format.
 */
export function isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * Detect locale from request headers (Accept-Language or Referer).
 * Falls back to 'pt'.
 */
export function detectLocale(request: Request): string {
    // Try Referer header first
    const referer = request.headers.get('referer') || '';
    if (referer.includes('/en/') || referer.includes('/en?')) return 'en';
    if (referer.includes('/pt/') || referer.includes('/pt?')) return 'pt';

    // Try Accept-Language
    const acceptLang = request.headers.get('accept-language') || '';
    if (acceptLang.startsWith('en')) return 'en';

    return 'pt';
}
