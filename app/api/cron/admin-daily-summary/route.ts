import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { sql } from '@/lib/db';
import { sendDailyPendingSummaryEmail } from '@/lib/admin-emails';

// Cron: daily summary of pending teams and videos for admins.
// Runs daily (0 12 * * * via vercel.json, 9:00 AM São Paulo) or manually via POST with the same CRON_SECRET.
export const maxDuration = 60;

function isAuthorized(request: NextRequest): boolean {
    const secret = process.env.CRON_SECRET;
    if (!secret) return false;

    const header = request.headers.get('authorization') || '';
    const provided = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';

    const a = crypto.createHash('sha256').update(provided).digest();
    const b = crypto.createHash('sha256').update(secret).digest();
    return crypto.timingSafeEqual(a, b);
}

async function run(request: NextRequest): Promise<NextResponse> {
    if (!isAuthorized(request)) {
        return NextResponse.json(
            { status: 'error', message: 'Não autorizado' },
            { status: 401 }
        );
    }

    try {
        // Fetch pending teams (payment confirmed, waiting for admin approval)
        const pendingTeams = await sql`
            SELECT id, name FROM teams
            WHERE status = 'pending_approval'
            ORDER BY created_at ASC
        `;

        // Fetch pending videos (uploaded, waiting for admin review)
        const pendingVideos = await sql`
            SELECT tv.id AS video_id, t.name AS team_name, tp.full_name AS player_name
            FROM team_videos tv
            JOIN teams t ON t.id = tv.team_id
            JOIN team_players tp ON tp.id = tv.player_id
            WHERE tv.status = 'pending'
            ORDER BY tv.created_at ASC
        `;

        await sendDailyPendingSummaryEmail(
            pendingTeams.map((t) => ({ name: t.name as string, id: t.id as number })),
            pendingVideos.map((v) => ({
                teamName: v.team_name as string,
                playerName: v.player_name as string,
                videoId: v.video_id as number,
            }))
        );

        return NextResponse.json({
            status: 'success',
            data: {
                pendingTeams: pendingTeams.length,
                pendingVideos: pendingVideos.length,
                ranAt: new Date().toISOString(),
            },
        });
    } catch (error) {
        console.error('[cron:admin-daily-summary] Error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}

export async function GET(request: NextRequest) {
    return run(request);
}

export async function POST(request: NextRequest) {
    return run(request);
}
