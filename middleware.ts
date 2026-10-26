import { NextRequest, NextResponse } from 'next/server';
import createIntlMiddleware from 'next-intl/middleware';
import { locales, defaultLocale } from './i18n/request';

const intlMiddleware = createIntlMiddleware({
    locales,
    defaultLocale,
    localePrefix: 'as-needed',
    // Metadata (alternates.languages) is the single source of truth for
    // hreflang. next-intl's Link headers would derive alternates by prefix
    // swapping, which is wrong for translated tournament slugs
    // (/torneio-valorant vs /en/valorant-tournament).
    alternateLinks: false
});

// Protected routes that require normal user authentication
// Note: championship URL aliases (/torneio-valorant/inscrever, /valorant-tournament/register)
// are also protected — they rewrite to /campeonato/inscrever internally, but the
// middleware runs on the original pathname, so both old and new paths must be listed.
const protectedPaths = [
    '/member',
    '/checkout/sucesso',
    '/campeonato/inscrever',
    '/torneio-valorant/inscrever',
    '/valorant-tournament/register',
];

function isProtectedPath(pathname: string): boolean {
    return protectedPaths.some(path => {
        const regex = new RegExp(`^(\/(${locales.join('|')}))?${path}(\/|$)`);
        return regex.test(pathname);
    });
}

export default async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const locale = locales.find(l => pathname.startsWith(`/${l}`)) || defaultLocale;

    // --- ADMIN ROUTES PROTECTION ---
    // If accessing /admin or /pt/admin (but NOT /admin/login)
    const isAdminRoute = new RegExp(`^(\/(${locales.join('|')}))?\/admin(\/|$)`).test(pathname);
    const isAdminLogin = new RegExp(`^(\/(${locales.join('|')}))?\/admin\/login`).test(pathname);

    if (isAdminRoute && !isAdminLogin) {
        const adminToken = request.cookies.get('vradar_admin_token')?.value;
        if (!adminToken || adminToken?.split('.').length !== 3) {
            const loginUrl = new URL(`/${locale}/admin/login`, request.url);
            return NextResponse.redirect(loginUrl);
        }
    }

    // --- NORMAL USER ROUTES PROTECTION ---
    if (isProtectedPath(pathname)) {
        const token = request.cookies.get('vradar_token')?.value;

        if (!token) {
            const loginUrl = new URL(`/${locale}/login`, request.url);
            loginUrl.searchParams.set('redirect', pathname);
            return NextResponse.redirect(loginUrl);
        }

        const parts = token.split('.');
        if (parts.length !== 3) {
            const loginUrl = new URL(`/${locale}/login`, request.url);
            loginUrl.searchParams.set('redirect', pathname);
            const response = NextResponse.redirect(loginUrl);
            response.cookies.set('vradar_token', '', { maxAge: 0, path: '/' });
            return response;
        }
    }

    // Continue with internationalization middleware
    return intlMiddleware(request);
}

export const config = {
    matcher: ['/', '/(pt|en)/:path*', '/((?!api|_next|_vercel|.*\\..*).*)', '/member/:path*']
};
