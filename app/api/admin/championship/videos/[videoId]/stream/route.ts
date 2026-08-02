import { NextRequest, NextResponse } from 'next/server';
import { head } from '@vercel/blob';
import { sql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';

interface RouteContext {
    params: Promise<{ videoId: string }>;
}

// GET /api/admin/championship/videos/[videoId]/stream
// Temporary redirect (302) to the stored blob so the admin can review the video.
// The blob URL is never exposed through the list API — only this route resolves it.
// Cache-Control is private/no-store so neither the redirect nor the video is cached.
export async function GET(request: NextRequest, { params }: RouteContext) {
    try {
        const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
        if (!token || !verifyAdminToken(token)) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const { videoId: videoIdStr } = await params;
        const videoId = parseInt(videoIdStr, 10);
        if (Number.isNaN(videoId)) {
            return NextResponse.json(
                { status: 'error', message: 'Vídeo não encontrado' },
                { status: 404 }
            );
        }

        const videos = await sql`
            SELECT id, blob_pathname, status FROM team_videos
            WHERE id = ${videoId} AND status != 'deleted'
        `;
        const video = videos[0];
        if (!video) {
            return NextResponse.json(
                { status: 'error', message: 'Vídeo não encontrado' },
                { status: 404 }
            );
        }

        let blobUrl: string;
        try {
            const blob = await head(video.blob_pathname);
            blobUrl = blob.url;
        } catch (headError) {
            console.error(`[admin] Failed to resolve blob for video ${videoId}:`, headError);
            return NextResponse.json(
                { status: 'error', message: 'Arquivo de vídeo não encontrado' },
                { status: 404 }
            );
        }

        return new NextResponse(null, {
            status: 302,
            headers: {
                Location: blobUrl,
                'Cache-Control': 'private, no-store',
            },
        });
    } catch (error) {
        console.error('[admin] Video stream error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
