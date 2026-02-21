import { NextRequest, NextResponse } from 'next/server';
import createIntlMiddleware from 'next-intl/middleware';
import { locales, defaultLocale } from './i18n/request';

const intlMiddleware = createIntlMiddleware({
    locales,
    defaultLocale,
    localePrefix: 'as-needed'
});

// Protected routes that require authentication
const protectedPaths = ['/member', '/checkout/sucesso', '/admin'];

function isProtectedPath(pathname: string): boolean {
    // Check if the path (with or without locale prefix) matches a protected path
    return protectedPaths.some(path => {
        // Match /member, /pt/member, /en/member, etc.
        const regex = new RegExp(`^(\/(${locales.join('|')}))?${path}(\/|$)`);
        return regex.test(pathname);
    });
}

export default async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // Check if this is a protected route
    if (isProtectedPath(pathname)) {
        const token = request.cookies.get('vradar_token')?.value;

        // No token = redirect to login
        if (!token) {
            const locale = locales.find(l => pathname.startsWith(`/${l}`)) || defaultLocale;
            const loginUrl = new URL(`/${locale}/login`, request.url);
            return NextResponse.redirect(loginUrl);
        }

        // Basic JWT structure validation (full verification happens on the server)
        // We just check if it looks like a valid JWT (3 parts separated by dots)
        const parts = token.split('.');
        if (parts.length !== 3) {
            const locale = locales.find(l => pathname.startsWith(`/${l}`)) || defaultLocale;
            const loginUrl = new URL(`/${locale}/login`, request.url);
            const response = NextResponse.redirect(loginUrl);
            // Clear invalid token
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
