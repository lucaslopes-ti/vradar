import { NextResponse } from 'next/server';

// Single runtime source of truth for the announced VRadar version and the
// download file name. When VRADAR_DOWNLOAD_URL is unset we fall back to the
// legacy 1.6 blob URL so existing behavior is preserved.
export const DEFAULT_DOWNLOAD_URL = 'https://k5tneyoobnepgazv.public.blob.vercel-storage.com/VRadar1.6_setup.zip';

export function getDownloadUrl(): string {
    return process.env.VRADAR_DOWNLOAD_URL || DEFAULT_DOWNLOAD_URL;
}

/**
 * Extract the blob file name from a download URL (e.g. "VRadar1.7_Setup.zip").
 * Resilient: falls back to a generic name when the URL is malformed.
 */
export function getDownloadFileName(url: string): string {
    try {
        const pathname = new URL(url).pathname;
        const name = pathname.split('/').filter(Boolean).pop();
        return name || 'VRadar_Setup.zip';
    } catch {
        return 'VRadar_Setup.zip';
    }
}

/**
 * Parse the VRadar version out of the download file name
 * (e.g. "VRadar1.7_Setup.zip" -> "1.7"). Returns null when no version can be parsed.
 */
export function parseVersionFromUrl(url: string): string | null {
    const fileName = getDownloadFileName(url);
    const match = fileName.match(/[Vv]?[Rr]adar\s*(\d+(?:\.\d+)*)/);
    return match ? match[1] : null;
}

export async function GET() {
    const version = parseVersionFromUrl(getDownloadUrl()) ?? '1.6';
    return NextResponse.json({
        version,
        url: '/api/download',
        mandatory: false
    }, {
        headers: {
            'Cache-Control': 'public, s-maxage=0, stale-while-revalidate=0',
        },
    });
}