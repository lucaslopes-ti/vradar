import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { detectLocale } from '@/lib/utils';
import { hasPremiumAccess } from '@/lib/access';
import { getDownloadUrl, getDownloadFileName } from '@/app/api/version/route';

// The file URL from Vercel Blob - single runtime source (see app/api/version/route.ts)
const DOWNLOAD_FILE_URL = getDownloadUrl();
const DOWNLOAD_FILE_NAME = getDownloadFileName(DOWNLOAD_FILE_URL);

export async function GET(request: NextRequest) {
    const locale = detectLocale(request);

    // Helper to get the login URL
    const getLoginUrl = () => {
        const url = new URL(request.url);
        return `${url.origin}/${locale}/login`;
    };

    try {
        // Check for auth token
        const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

        if (!token) {
            // Redirect to login page instead of showing JSON
            return NextResponse.redirect(getLoginUrl());
        }

        // Verify token
        const payload = verifyToken(token);
        if (!payload) {
            // Token expired - redirect to login
            const response = NextResponse.redirect(getLoginUrl());
            response.cookies.set(AUTH_COOKIE_NAME, '', { maxAge: 0, path: '/' });
            return response;
        }

        // Check premium access: paid OR active championship bonus OR trial
        const access = await hasPremiumAccess(payload.userId);

        if (!access.allowed) {
            // User doesn't have access and trial/bonus expired - redirect to pricing page
            const url = new URL(request.url);
            return NextResponse.redirect(`${url.origin}/${locale}#pricing`);
        }

        // Proxy the download file (Add cache buster to Blob URL to bypass Vercel Edge Cache)
        const fileUrl = new URL(DOWNLOAD_FILE_URL);
        fileUrl.searchParams.set('t', String(Date.now()));
        const fileResponse = await fetch(fileUrl.toString(), { cache: 'no-store' });
        if (!fileResponse.ok) {
            throw new Error(`Failed to fetch download file: ${fileResponse.status}`);
        }

        return new NextResponse(fileResponse.body, {
            headers: {
                'Content-Type': 'application/zip',
                'Content-Disposition': `attachment; filename="${DOWNLOAD_FILE_NAME}"`,
                'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            },
        });

    } catch (error) {
        console.error('Download error:', error);
        // On error, redirect to login
        return NextResponse.redirect(getLoginUrl());
    }
}
