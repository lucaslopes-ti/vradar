import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { sql, getSql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME, hashPassword } from '@/lib/auth';
import { adminVideoDecisionSchema } from '@/lib/api-types';
import { audit } from '@/lib/audit';
import {
    sendVideoApprovedEmail,
    sendVideoRejectedEmail,
    sendCaptainVideoUpdateEmail,
    sendBonusGrantedEmail,
    getSetPasswordUrl,
} from '@/lib/team-emails';

interface RouteContext {
    params: Promise<{ videoId: string }>;
}

const ADMIN_LABEL = 'admin';

function getClientIp(request: NextRequest): string | null {
    const fwd = request.headers.get('x-forwarded-for');
    if (fwd) return fwd.split(',')[0].trim();
    return request.headers.get('x-real-ip');
}

// POST /api/admin/championship/videos/[videoId]/decision
// Admin approves or rejects a pending Libras video.
// On approval: marks the video approved, validates the player, creates a shadow
// account + VRadar bonus if the player has no VRadar account yet.
// Emails are always sent OUTSIDE the DB transaction (never break the operation).
export async function POST(request: NextRequest, { params }: RouteContext) {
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

        const body = await request.json();
        const result = adminVideoDecisionSchema.safeParse(body);
        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { action, reason } = result.data;

        if (action === 'approve') {
            const db = getSql();

            // Atomic: lock video row + fetch relations in the same transaction.
            const txResult = await db.transaction([
                db`
                    SELECT
                        tv.id AS video_id,
                        tv.status AS video_status,
                        tv.player_id,
                        tv.team_id,
                        tv.championship_id,
                        tp.full_name AS player_name,
                        tp.email AS player_email,
                        t.name AS team_name,
                        c.name AS championship_name
                    FROM team_videos tv
                    JOIN team_players tp ON tp.id = tv.player_id
                    JOIN teams t ON t.id = tv.team_id
                    JOIN championships c ON c.id = tv.championship_id
                    WHERE tv.id = ${videoId} AND tv.status = 'pending'
                    FOR UPDATE OF tv
                `,
            ]);

            const video = txResult[0]?.[0];
            if (!video) {
                return NextResponse.json(
                    { status: 'error', message: 'Este vídeo não está mais pendente' },
                    { status: 409 }
                );
            }

            const playerEmail = video.player_email as string | null;
            const playerName = video.player_name as string;
            const championshipName = video.championship_name as string;
            const teamName = video.team_name as string;

            // Captain info (for the notification email)
            const captains = await sql`
                SELECT full_name, email FROM team_players
                WHERE team_id = ${video.team_id} AND role = 'captain'
                LIMIT 1
            `;
            const captain = captains[0];

            const hasPlayerEmail = typeof playerEmail === 'string' && playerEmail.trim() !== '';

            let userId: number | null = null;
            let shadowAccountCreated = false;
            let resetToken: string | null = null;

            if (hasPlayerEmail) {
                // Shadow account (if the player has no VRadar account yet)
                const existingUsers = await sql`
                    SELECT id FROM users WHERE LOWER(email) = LOWER(${playerEmail}) LIMIT 1
                `;
                if (existingUsers.length > 0) {
                    userId = existingUsers[0].id;
                } else {
                    const passwordHash = await hashPassword(crypto.randomBytes(64).toString('hex'));
                    const newUsers = await sql`
                        INSERT INTO users (email, name, password_hash, paid, email_verified)
                        VALUES (${playerEmail}, ${playerName}, ${passwordHash}, FALSE, FALSE)
                        ON CONFLICT (email) DO NOTHING
                        RETURNING id
                    `;
                    if (newUsers.length > 0) {
                        userId = newUsers[0].id;
                        resetToken = crypto.randomUUID();
                        await sql`
                            UPDATE users
                            SET reset_token = ${resetToken}, reset_token_expires = NOW() + INTERVAL '7 days'
                            WHERE id = ${userId}
                        `;
                        shadowAccountCreated = true;
                    } else {
                        const reUsers = await sql`
                            SELECT id FROM users WHERE LOWER(email) = LOWER(${playerEmail}) LIMIT 1
                        `;
                        userId = reUsers[0].id;
                    }
                }
            } else {
                console.warn(
                    `[admin] Video ${videoId} approved for a player without email ` +
                    `(player_id=${video.player_id}, team_id=${video.team_id}); ` +
                    'skipping shadow account and VRadar bonus'
                );
            }

            // Transaction: approve + validate (+ bonus only when a user exists)
            const approveTxQueries = [
                db`
                    UPDATE team_videos
                    SET status = 'approved', reviewed_by = NULL, reviewed_at = NOW()
                    WHERE id = ${videoId} AND status = 'pending'
                    RETURNING id
                `,
                db`
                    UPDATE team_players tp
                    SET video_status = 'approved', validated_at = NOW()
                    FROM team_videos tv
                    WHERE tv.id = ${videoId} AND tv.status = 'approved' AND tp.id = ${video.player_id}
                `,
            ];
            if (userId !== null) {
                approveTxQueries.push(db`
                    INSERT INTO vradar_bonuses (user_id, championship_id, team_player_id, source, expires_at)
                    SELECT ${userId}, ${video.championship_id}, ${video.player_id}, 'championship',
                           (SELECT COALESCE(ends_at, created_at + INTERVAL '90 days')
                            FROM championships WHERE id = ${video.championship_id}) + INTERVAL '30 days'
                    WHERE EXISTS (SELECT 1 FROM team_videos WHERE id = ${videoId} AND status = 'approved')
                    ON CONFLICT (user_id, championship_id, team_player_id)
                    DO UPDATE SET expires_at = EXCLUDED.expires_at, revoked_at = NULL
                `);
            }
            const approveResult = await db.transaction(approveTxQueries);

            if (approveResult[0].length === 0) {
                return NextResponse.json(
                    { status: 'error', message: 'Este vídeo não está mais pendente' },
                    { status: 409 }
                );
            }

            // Bonus expiry (for the emails)
            const bonusRows = await sql`
                SELECT expires_at FROM vradar_bonuses
                WHERE team_player_id = ${video.player_id}
                  AND championship_id = ${video.championship_id}
                  AND revoked_at IS NULL
                LIMIT 1
            `;
            const bonusExpiresAt = bonusRows[0]?.expires_at ?? null;

            // Audit
            await audit({
                actorType: 'admin',
                actorLabel: ADMIN_LABEL,
                action: 'video.approved',
                targetType: 'video',
                targetId: videoId,
                ip: getClientIp(request) ?? undefined,
                userAgent: request.headers.get('user-agent') || undefined,
                payload: {
                    playerId: video.player_id,
                    teamId: video.team_id,
                    championshipId: video.championship_id,
                    shadowAccountCreated,
                    bonusExpiresAt,
                },
            });

            // Emails (outside the transaction)
            if (playerEmail) {
                await sendVideoApprovedEmail(playerEmail, playerName, championshipName, bonusExpiresAt);
                if (shadowAccountCreated && resetToken) {
                    await sendBonusGrantedEmail(
                        playerEmail,
                        playerName,
                        championshipName,
                        bonusExpiresAt,
                        getSetPasswordUrl(resetToken, 'pt')
                    );
                }
            }
            if (captain?.email) {
                await sendCaptainVideoUpdateEmail(
                    captain.email,
                    captain.full_name || 'Capitão',
                    teamName,
                    `Vídeo aprovado: ${playerName}`
                );
            }

            return NextResponse.json({
                status: 'success',
                data: { approved: true, shadowAccountCreated },
            });
        }

        // ── Reject ──
        const rejectReason = (reason || '').trim() || 'Não informado pela organização';
        const db = getSql();
        // Video data is fetched inside the same transaction (guarded by status = 'pending').
        const txResult = await db.transaction([
            db`
                SELECT
                    tv.id AS video_id,
                    tv.status AS video_status,
                    tv.player_id,
                    tv.team_id,
                    tv.championship_id,
                    tp.full_name AS player_name,
                    tp.email AS player_email,
                    t.name AS team_name,
                    c.name AS championship_name
                FROM team_videos tv
                JOIN team_players tp ON tp.id = tv.player_id
                JOIN teams t ON t.id = tv.team_id
                JOIN championships c ON c.id = tv.championship_id
                WHERE tv.id = ${videoId} AND tv.status = 'pending'
                FOR UPDATE OF tv
            `,
            db`
                UPDATE team_videos
                SET status = 'rejected', reviewed_by = NULL, reviewed_at = NOW(),
                    rejection_reason = ${rejectReason}
                WHERE id = ${videoId} AND status = 'pending'
                RETURNING id
            `,
            db`
                UPDATE team_players tp
                SET video_status = 'rejected', validated_at = NULL
                FROM team_videos tv
                WHERE tv.id = ${videoId} AND tv.status = 'rejected'
                  AND tp.id = (SELECT player_id FROM team_videos WHERE id = ${videoId})
            `,
            db`
                UPDATE vradar_bonuses
                SET revoked_at = NOW(), revoke_reason = 'video_rejected'
                WHERE team_player_id = (SELECT player_id FROM team_videos WHERE id = ${videoId})
                  AND revoked_at IS NULL
            `,
        ]);

        const video = txResult[0]?.[0];
        if (!video || txResult[1].length === 0) {
            return NextResponse.json(
                { status: 'error', message: 'Este vídeo não está mais pendente' },
                { status: 409 }
            );
        }

        const playerEmail = video.player_email as string | null;
        const playerName = video.player_name as string;
        const teamName = video.team_name as string;

        // Captain info (for the notification email) — best-effort
        const captains = await sql`
            SELECT full_name, email FROM team_players
            WHERE team_id = ${video.team_id} AND role = 'captain'
            LIMIT 1
        `;
        const captain = captains[0];

        await audit({
            actorType: 'admin',
            actorLabel: ADMIN_LABEL,
            action: 'video.rejected',
            targetType: 'video',
            targetId: videoId,
            ip: getClientIp(request) ?? undefined,
            userAgent: request.headers.get('user-agent') || undefined,
            payload: {
                playerId: video.player_id,
                teamId: video.team_id,
                championshipId: video.championship_id,
                reason: rejectReason,
            },
        });

        // Emails (outside the transaction)
        const base = process.env.NEXT_PUBLIC_APP_URL || 'https://vradar.com.br';
        const resubmitUrl = `${base}/pt/torneio-valorant/times?team_id=${video.team_id}`;

        if (playerEmail) {
            await sendVideoRejectedEmail(playerEmail, playerName, rejectReason, resubmitUrl);
        }
        if (captain?.email) {
            await sendCaptainVideoUpdateEmail(
                captain.email,
                captain.full_name || 'Capitão',
                teamName,
                `Vídeo rejeitado: ${playerName}`
            );
        }

        return NextResponse.json({
            status: 'success',
            data: { approved: false },
        });
    } catch (error) {
        console.error('[admin] Video decision error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
