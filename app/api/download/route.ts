import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { sql } from '@/lib/db';
import { detectLocale } from '@/lib/utils';

// The file URL from Vercel Blob - set this after uploading the file
const DOWNLOAD_FILE_URL = process.env.VRADAR_DOWNLOAD_URL || 'https://k5tneyoobnepgazv.public.blob.vercel-storage.com/VRadar1.6_setup.zip';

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

        // Check if user has paid or is in trial
        const result = await sql`
            SELECT paid, created_at FROM users WHERE id = ${payload.userId}
        `;

        const user = result[0];
        if (!user) {
            const url = new URL(request.url);
            return NextResponse.redirect(`${url.origin}/${locale}#pricing`);
        }

        const createdAt = new Date(user.created_at);
        const now = new Date();
        const diffTime = now.getTime() - createdAt.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        const trialActive = diffDays < 15;

        if (!user.paid && !trialActive) {
            // User hasn't paid and trial expired - redirect to pricing page
            const url = new URL(request.url);
            return NextResponse.redirect(`${url.origin}/${locale}#pricing`);
        }

        // Proxy the download file (Add cache buster to Blob URL to bypass Vercel Edge Cache)
        const fileUrlWithBuster = `${DOWNLOAD_FILE_URL}?t=${Date.now()}`;
        const fileResponse = await fetch(fileUrlWithBuster, { cache: 'no-store' });
        if (!fileResponse.ok) {
            throw new Error(`Failed to fetch download file: ${fileResponse.status}`);
        }

        return new NextResponse(fileResponse.body, {
            headers: {
                'Content-Type': 'application/zip',
                'Content-Disposition': 'attachment; filename="VRadar1.6_Setup.zip"',
                'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            },
        });

    } catch (error) {
        console.error('Download error:', error);
        // On error, redirect to login
        return NextResponse.redirect(getLoginUrl());
    }
}
