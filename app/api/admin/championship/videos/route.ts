import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';

const VALID_STATUSES = ['pending', 'approved', 'rejected'] as const;

// GET /api/admin/championship/videos?status=pending&limit=50&offset=0
// Admin review queue. Blob URLs are never exposed — admins open the video
// via the /stream route (temporary, short-lived redirect).
export async function GET(request: NextRequest) {
    try {
        const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
        if (!token || !verifyAdminToken(token)) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const sp = request.nextUrl.searchParams;
        const statusParam = sp.get('status') || 'pending';
        if (!(VALID_STATUSES as readonly string[]).includes(statusParam)) {
            return NextResponse.json(
                { status: 'error', message: 'Status inválido' },
                { status: 400 }
            );
        }

        let limit = Number(sp.get('limit')) || 50;
        if (!Number.isFinite(limit) || limit < 1) limit = 50;
        if (limit > 100) limit = 100;

        let offset = Number(sp.get('offset')) || 0;
        if (!Number.isFinite(offset) || offset < 0) offset = 0;

        const videos = await sql`
            SELECT
                tv.id AS video_id,
                tv.status AS video_status,
                tv.expires_at,
                tv.reviewed_at,
                tv.rejection_reason,
                tv.size_bytes,
                tv.duration_seconds,
                tv.created_at,
                tp.id AS player_id,
                tp.full_name AS player_name,
                tp.valorant_nick,
                tp.role,
                tp.email AS player_email,
                t.id AS team_id,
                t.name AS team_name,
                t.tag AS team_tag,
                c.id AS championship_id,
                c.name AS championship_name
            FROM team_videos tv
            JOIN team_players tp ON tp.id = tv.player_id
            JOIN teams t ON t.id = tv.team_id
            JOIN championships c ON c.id = tv.championship_id
            WHERE tv.status = ${statusParam}
            ORDER BY tv.created_at ASC
            LIMIT ${limit} OFFSET ${offset}
        `;

        const result = videos.map((v) => ({
            video_id: v.video_id,
            status: v.video_status,
            player: {
                id: v.player_id,
                full_name: v.player_name,
                valorant_nick: v.valorant_nick,
                role: v.role,
                email: v.player_email,
            },
            team: {
                id: v.team_id,
                name: v.team_name,
                tag: v.team_tag,
            },
            championship: {
                id: v.championship_id,
                name: v.championship_name,
            },
            size_bytes: v.size_bytes,
            duration_seconds: v.duration_seconds,
            created_at: v.created_at,
            reviewed_at: v.reviewed_at,
            rejection_reason: v.rejection_reason,
            expires_at: v.expires_at,
            // Temporary, short-lived stream URL — the admin opens this to view the video.
            stream_url: `/api/admin/championship/videos/${v.video_id}/stream`,
        }));

        return NextResponse.json({ status: 'success', videos: result });
    } catch (error) {
        console.error('[admin] Videos queue error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
