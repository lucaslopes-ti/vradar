import { NextRequest, NextResponse } from 'next/server';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { del, head } from '@vercel/blob';
import { sql, getSql } from '@/lib/db';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { videoUploadConsentSchema } from '@/lib/api-types';
import { audit } from '@/lib/audit';
import { detectLocale } from '@/lib/utils';
import { sendVideoPendingReviewEmail } from '@/lib/admin-emails';

interface RouteContext {
    params: Promise<{ teamId: string; playerId: string }>;
}

const MAX_SIZE_BYTES = 50 * 1024 * 1024; // 50MB
const ALLOWED_CONTENT_TYPE = 'video/mp4';

// Expected pathname: championship-videos/<championshipId>/<teamId>/<playerId>-<randomBase62>.mp4
const PATHNAME_REGEX = /^championship-videos\/(\d+)\/(\d+)\/(\d+)-[A-Za-z0-9]{6,}\.mp4$/;

class HttpError extends Error {
    status: number;

    constructor(status: number, message: string) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
    }
}

function getClientIp(request: NextRequest): string | null {
    const fwd = request.headers.get('x-forwarded-for');
    if (fwd) return fwd.split(',')[0].trim();
    return request.headers.get('x-real-ip');
}

function getCallbackUrl(request: NextRequest): string {
    const reqUrl = new URL(request.url);
    const origin = process.env.NEXT_PUBLIC_APP_URL || reqUrl.origin;
    return `${origin}${reqUrl.pathname}`;
}

function isMp4MagicBytes(buffer: Uint8Array): boolean {
    return (
        buffer.length >= 8 &&
        buffer[4] === 0x66 && // 'f'
        buffer[5] === 0x74 && // 't'
        buffer[6] === 0x79 && // 'y'
        buffer[7] === 0x70    // 'p'
    );
}

// POST /api/championship/teams/[teamId]/players/[playerId]/video/upload
// Client-upload flow (Vercel Blob). Handles both events:
//   - blob.generate-client-token → validates & returns a scoped client token
//   - blob.upload-completed      → verifies the blob and persists it atomically
export async function POST(request: NextRequest, { params }: RouteContext) {
    try {
        const body = (await request.json()) as HandleUploadBody;

        const jsonResponse = await handleUpload({
            body,
            request,
            onBeforeGenerateToken: async (pathname, clientPayload) => {
                const { teamId, playerId } = await params;
                const teamIdNum = parseInt(teamId, 10);
                const playerIdNum = parseInt(playerId, 10);

                if (Number.isNaN(teamIdNum) || Number.isNaN(playerIdNum)) {
                    throw new HttpError(404, 'Time ou jogador não encontrado');
                }

                // 1. Auth
                const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
                const payload = token ? verifyToken(token) : null;
                if (!payload) {
                    throw new HttpError(401, 'Não autenticado');
                }

                // 2. Ownership (only the captain can upload videos)
                const teams = await sql`
                    SELECT id, captain_user_id, championship_id
                    FROM teams
                    WHERE id = ${teamIdNum}
                `;
                const team = teams[0];
                if (!team) {
                    throw new HttpError(404, 'Time não encontrado');
                }
                if (team.captain_user_id !== payload.userId) {
                    throw new HttpError(403, 'Apenas o líder do time pode enviar vídeos');
                }
                const championshipId = team.championship_id as number;

                // Pathname must match the expected format (and the route's ids)
                const match = PATHNAME_REGEX.exec(pathname);
                if (
                    !match ||
                    Number(match[1]) !== championshipId ||
                    Number(match[2]) !== teamIdNum ||
                    Number(match[3]) !== playerIdNum
                ) {
                    throw new HttpError(400, 'Caminho de arquivo inválido');
                }

                // 3. Player must belong to this team
                const players = await sql`
                    SELECT id FROM team_players WHERE id = ${playerIdNum} AND team_id = ${teamIdNum}
                `;
                if (players.length === 0) {
                    throw new HttpError(404, 'Jogador não encontrado');
                }

                // 4. Validate the consent payload
                let consent;
                try {
                    consent = videoUploadConsentSchema.parse(JSON.parse(clientPayload || '{}'));
                } catch {
                    throw new HttpError(400, 'Payload de upload inválido');
                }

                // 5. Rate limiting: 5/h per player, 20/day per team
                const hourCount = await sql`
                    SELECT COUNT(*)::int AS cnt
                    FROM team_videos
                    WHERE player_id = ${playerIdNum} AND created_at > NOW() - INTERVAL '1 hour'
                `;
                if ((hourCount[0]?.cnt ?? 0) >= 5) {
                    throw new HttpError(429, 'Limite de uploads por hora atingido para este jogador');
                }
                const dayCount = await sql`
                    SELECT COUNT(*)::int AS cnt
                    FROM team_videos
                    WHERE team_id = ${teamIdNum} AND created_at > NOW() - INTERVAL '24 hours'
                `;
                if ((dayCount[0]?.cnt ?? 0) >= 20) {
                    throw new HttpError(429, 'Limite de uploads por dia atingido para este time');
                }

                // 6. No approved video yet (resubmit only for pending/rejected/missing)
                const approvedVideo = await sql`
                    SELECT id FROM team_videos
                    WHERE player_id = ${playerIdNum} AND status = 'approved'
                    LIMIT 1
                `;
                if (approvedVideo.length > 0) {
                    throw new HttpError(409, 'Este jogador já possui um vídeo aprovado');
                }

                // 7. Championship must exist, be active and within the extended window
                const champs = await sql`
                    SELECT * FROM championships
                    WHERE id = ${championshipId} AND is_active = TRUE
                `;
                const championship = champs[0];
                if (!championship) {
                    throw new HttpError(404, 'Campeonato não encontrado');
                }
                const extendedDeadline = new Date(
                    new Date(championship.registration_closes_at).getTime() + 14 * 24 * 60 * 60 * 1000
                );
                if (new Date() > extendedDeadline) {
                    throw new HttpError(400, 'A janela de envio de vídeos encerrou');
                }

                return {
                    allowedContentTypes: [ALLOWED_CONTENT_TYPE],
                    maximumSizeInBytes: MAX_SIZE_BYTES,
                    addRandomSuffix: false,
                    allowOverwrite: false,
                    callbackUrl: getCallbackUrl(request),
                    tokenPayload: JSON.stringify({
                        teamId: teamIdNum,
                        playerId: playerIdNum,
                        championshipId,
                        captainUserId: payload.userId,
                        consentTextVersion: consent.consent_text_version,
                        guardianDeclaration: consent.guardian_declaration,
                        consentAccepted: true,
                        expectedDurationSeconds: consent.expected_duration_seconds,
                        expectedSizeBytes: consent.expected_size_bytes,
                        ip: getClientIp(request),
                        userAgent: request.headers.get('user-agent') || null,
                        locale: detectLocale(request),
                    }),
                };
            },
            onUploadCompleted: async ({ blob, tokenPayload }) => {
                let tp: {
                    teamId: number;
                    playerId: number;
                    championshipId: number;
                    captainUserId?: number;
                    consentTextVersion: string;
                    guardianDeclaration: boolean;
                    consentAccepted: boolean;
                    expectedDurationSeconds?: number;
                    expectedSizeBytes?: number;
                    ip?: string | null;
                    userAgent?: string | null;
                    locale?: string;
                };
                try {
                    tp = JSON.parse(tokenPayload || '{}');
                } catch {
                    await del(blob.url).catch(() => {});
                    throw new Error('tokenPayload inválido no callback de upload');
                }

                // Post-upload verification
                let sizeBytes: number;
                try {
                    const headRes = await fetch(blob.url, { method: 'HEAD' });
                    const headerLength = Number(headRes.headers.get('content-length') ?? NaN);
                    if (Number.isFinite(headerLength)) {
                        sizeBytes = headerLength;
                    } else {
                        // Fallback: fetch authoritative metadata from the Blob API
                        sizeBytes = (await head(blob.url)).size;
                    }
                    if (!Number.isFinite(sizeBytes) || sizeBytes > MAX_SIZE_BYTES) {
                        await del(blob.url).catch(() => {});
                        throw new Error('Arquivo maior que 50MB');
                    }
                } catch (verifyError) {
                    await del(blob.url).catch(() => {});
                    throw verifyError;
                }

                try {
                    const rangeRes = await fetch(blob.url, { headers: { Range: 'bytes=0-4095' } });
                    const buffer = new Uint8Array(await rangeRes.arrayBuffer());
                    if (!isMp4MagicBytes(buffer)) {
                        await del(blob.url).catch(() => {});
                        throw new Error('Arquivo não é um MP4 válido');
                    }
                } catch (verifyError) {
                    await del(blob.url).catch(() => {});
                    throw verifyError;
                }

                // Fetch previous non-deleted videos so we can purge their blobs after commit
                const previous = await sql`
                    SELECT id, blob_pathname FROM team_videos
                    WHERE player_id = ${tp.playerId} AND status != 'deleted'
                `;

                const durationSeconds = tp.expectedDurationSeconds ?? null;
                const mimeType = blob.contentType || ALLOWED_CONTENT_TYPE;

                // Atomic transaction:
                //  a) soft-delete the previous video (if any)
                //  b) insert the new team_videos row with expires_at = COALESCE(ends_at, created_at + 90d) + 7d
                //  c) insert the video_consents row
                //  d) update team_players.video_status
                const db = getSql();
                let videoId: number;
                try {
                    const txResult = await db.transaction([
                        db`
                            UPDATE team_videos
                            SET status = 'deleted', deleted_at = NOW(), deletion_reason = 'resubmit'
                            WHERE player_id = ${tp.playerId} AND status != 'deleted'
                        `,
                        db`
                            WITH new_video AS (
                                INSERT INTO team_videos (
                                    team_id, player_id, championship_id,
                                    blob_url, blob_pathname, duration_seconds,
                                    size_bytes, mime_type, status, expires_at
                                )
                                SELECT ${tp.teamId}, ${tp.playerId}, ${tp.championshipId},
                                       ${blob.url}, ${blob.pathname}, ${durationSeconds},
                                       ${sizeBytes}, ${mimeType}, 'pending',
                                       (SELECT COALESCE(ends_at, created_at + INTERVAL '90 days') + INTERVAL '7 days'
                                        FROM championships WHERE id = ${tp.championshipId})
                                RETURNING id
                            ),
                            consent AS (
                                INSERT INTO video_consents (
                                    video_id, player_id, ip, user_agent,
                                    consent_text_version, locale, guardian_declaration
                                )
                                SELECT id, ${tp.playerId}, ${tp.ip ?? null}, ${tp.userAgent ?? null},
                                       ${tp.consentTextVersion}, ${tp.locale || 'pt'}, ${tp.guardianDeclaration}
                                FROM new_video
                                RETURNING video_id
                            )
                            SELECT video_id FROM consent
                        `,
                        db`
                            UPDATE team_players
                            SET video_status = 'pending',
                                guardian_declaration = ${tp.guardianDeclaration},
                                validated_at = NULL
                            WHERE id = ${tp.playerId}
                        `,
                    ]);

                    const inserted = txResult[1]?.[0] as { video_id?: number } | undefined;
                    if (!inserted?.video_id) {
                        throw new Error('Falha ao registrar o vídeo no banco');
                    }
                    videoId = inserted.video_id;
                } catch (txError) {
                    // Roll back the uploaded blob when the DB transaction fails
                    await del(blob.url).catch(() => {});
                    throw txError;
                }

                // Purge the previous blob(s) — best effort, never breaks the operation
                for (const prev of previous) {
                    await del(prev.blob_pathname).catch((delError) => {
                        console.error(`[video-upload] Falha ao apagar blob anterior ${prev.blob_pathname}:`, delError);
                    });
                }

                // Audit trail (never breaks the operation)
                await audit({
                    actorType: 'user',
                    actorUserId: tp.captainUserId,
                    actorLabel: 'player',
                    action: 'video.uploaded',
                    targetType: 'video',
                    targetId: videoId,
                    ip: tp.ip ?? undefined,
                    userAgent: tp.userAgent ?? undefined,
                    payload: {
                        teamId: tp.teamId,
                        playerId: tp.playerId,
                        championshipId: tp.championshipId,
                        sizeBytes,
                        durationSeconds,
                        status: 'pending',
                    },
                });

                // Notify admin(s) that a new video is pending review.
                try {
                    // Fetch team name and player name for the email
                    const notifyRows = await sql`
                        SELECT t.name AS team_name, tp.full_name AS player_name
                        FROM teams t
                        JOIN team_players tp ON tp.id = ${tp.playerId}
                        WHERE t.id = ${tp.teamId}
                    `;
                    if (notifyRows.length > 0) {
                        await sendVideoPendingReviewEmail(
                            notifyRows[0].team_name,
                            notifyRows[0].player_name,
                            videoId
                        );
                    }
                } catch (adminEmailError) {
                    console.error(`[video-upload] Failed to send admin video-pending notification for video ${videoId}:`, adminEmailError);
                }
            },
        });

        return NextResponse.json(jsonResponse);
    } catch (error) {
        if (error instanceof HttpError) {
            return NextResponse.json(
                { status: 'error', message: error.message },
                { status: error.status }
            );
        }
        console.error('[video-upload] Error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
