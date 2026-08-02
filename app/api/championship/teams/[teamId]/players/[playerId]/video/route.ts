import { NextRequest, NextResponse } from 'next/server';
import { del } from '@vercel/blob';
import { sql, getSql } from '@/lib/db';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { audit } from '@/lib/audit';

interface RouteContext {
    params: Promise<{ teamId: string; playerId: string }>;
}

function getClientIp(request: NextRequest): string | null {
    const fwd = request.headers.get('x-forwarded-for');
    if (fwd) return fwd.split(',')[0].trim();
    return request.headers.get('x-real-ip');
}

// DELETE /api/championship/teams/[teamId]/players/[playerId]/video
// The captain may delete a pending/rejected video so the player can resubmit.
// Approved videos cannot be deleted here (kept for auditability).
export async function DELETE(request: NextRequest, { params }: RouteContext) {
    try {
        const { teamId, playerId } = await params;
        const teamIdNum = parseInt(teamId, 10);
        const playerIdNum = parseInt(playerId, 10);

        if (Number.isNaN(teamIdNum) || Number.isNaN(playerIdNum)) {
            return NextResponse.json(
                { status: 'error', message: 'Time ou jogador não encontrado' },
                { status: 404 }
            );
        }

        // Auth
        const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
        const payload = token ? verifyToken(token) : null;
        if (!payload) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        // Ownership
        const teams = await sql`
            SELECT id, captain_user_id, championship_id FROM teams WHERE id = ${teamIdNum}
        `;
        const team = teams[0];
        if (!team) {
            return NextResponse.json(
                { status: 'error', message: 'Time não encontrado' },
                { status: 404 }
            );
        }
        if (team.captain_user_id !== payload.userId) {
            return NextResponse.json(
                { status: 'error', message: 'Apenas o líder do time pode excluir vídeos' },
                { status: 403 }
            );
        }

        // Player must belong to the team
        const players = await sql`
            SELECT id FROM team_players WHERE id = ${playerIdNum} AND team_id = ${teamIdNum}
        `;
        if (players.length === 0) {
            return NextResponse.json(
                { status: 'error', message: 'Jogador não encontrado' },
                { status: 404 }
            );
        }

        // Latest non-deleted video for this player
        const videos = await sql`
            SELECT id, status, blob_pathname FROM team_videos
            WHERE player_id = ${playerIdNum} AND status != 'deleted'
            ORDER BY created_at DESC
            LIMIT 1
        `;
        const video = videos[0];
        if (!video) {
            return NextResponse.json(
                { status: 'error', message: 'Nenhum vídeo para excluir' },
                { status: 404 }
            );
        }
        if (video.status === 'approved') {
            return NextResponse.json(
                { status: 'error', message: 'Vídeos aprovados não podem ser excluídos' },
                { status: 409 }
            );
        }

        // Delete the blob (best effort — DB state is authoritative)
        await del(video.blob_pathname).catch((delError) => {
            console.error(`[video-delete] Falha ao apagar blob ${video.blob_pathname}:`, delError);
        });

        // Atomic DB updates
        const db = getSql();
        await db.transaction([
            db`
                UPDATE team_videos
                SET status = 'deleted', deleted_at = NOW(), deletion_reason = 'resubmit'
                WHERE id = ${video.id} AND status != 'deleted'
            `,
            db`
                UPDATE team_players SET video_status = 'missing', validated_at = NULL
                WHERE id = ${playerIdNum}
            `,
        ]);

        await audit({
            actorType: 'user',
            actorUserId: payload.userId,
            actorLabel: 'captain',
            action: 'video.deleted',
            targetType: 'video',
            targetId: video.id,
            ip: getClientIp(request) ?? undefined,
            userAgent: request.headers.get('user-agent') || undefined,
            payload: {
                teamId: teamIdNum,
                playerId: playerIdNum,
                championshipId: team.championship_id,
                deletionReason: 'resubmit',
                videoStatus: video.status,
            },
        });

        return new NextResponse(null, { status: 204 });
    } catch (error) {
        console.error('[video-delete] Error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
