import { NextRequest, NextResponse } from 'next/server';
import { del } from '@vercel/blob';
import { sql, getSql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { audit } from '@/lib/audit';

interface RouteContext {
    params: Promise<{ videoId: string }>;
}

const VALID_REASONS = ['early_erasure', 'admin_action'] as const;

function getClientIp(request: NextRequest): string | null {
    const fwd = request.headers.get('x-forwarded-for');
    if (fwd) return fwd.split(',')[0].trim();
    return request.headers.get('x-real-ip');
}

// DELETE /api/admin/championship/videos/[videoId]?reason=early_erasure|admin_action
// Early erasure (LGPD art. 18, VI) or admin action: deletes the blob and marks
// the video + player as erased. The blob is deleted first (best effort), then
// the DB state is updated atomically.
export async function DELETE(request: NextRequest, { params }: RouteContext) {
    try {
        const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
        if (!token || !verifyAdminToken(token)) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const reason = request.nextUrl.searchParams.get('reason') || '';
        if (!(VALID_REASONS as readonly string[]).includes(reason)) {
            return NextResponse.json(
                { status: 'error', message: 'Parâmetro "reason" inválido' },
                { status: 400 }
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
            SELECT id, blob_pathname, player_id, team_id, championship_id FROM team_videos
            WHERE id = ${videoId} AND status != 'deleted'
        `;
        const video = videos[0];
        if (!video) {
            return NextResponse.json(
                { status: 'error', message: 'Vídeo não encontrado' },
                { status: 404 }
            );
        }

        // 1. Delete the blob (best effort — DB state is authoritative)
        await del(video.blob_pathname).catch((delError) => {
            console.error(`[admin] Falha ao apagar blob ${video.blob_pathname}:`, delError);
        });

        // 2-4. Atomic DB updates: mark deleted + player missing + revoke bonus
        const db = getSql();
        await db.transaction([
            db`
                UPDATE team_videos
                SET status = 'deleted', deleted_at = NOW(), deletion_reason = ${reason}
                WHERE id = ${videoId} AND status != 'deleted'
            `,
            db`
                UPDATE team_players SET video_status = 'missing', validated_at = NULL
                WHERE id = ${video.player_id}
            `,
            db`
                UPDATE vradar_bonuses
                SET revoked_at = NOW(), revoke_reason = ${reason === 'early_erasure' ? 'early_erasure' : 'admin_action'}
                WHERE team_player_id = ${video.player_id} AND revoked_at IS NULL
            `,
        ]);

        // 5. Audit
        await audit({
            actorType: 'admin',
            actorLabel: 'admin',
            action: 'video.deleted',
            targetType: 'video',
            targetId: videoId,
            ip: getClientIp(request) ?? undefined,
            userAgent: request.headers.get('user-agent') || undefined,
            payload: {
                playerId: video.player_id,
                teamId: video.team_id,
                championshipId: video.championship_id,
                deletionReason: reason,
            },
        });

        return new NextResponse(null, { status: 204 });
    } catch (error) {
        console.error('[admin] Video delete error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
