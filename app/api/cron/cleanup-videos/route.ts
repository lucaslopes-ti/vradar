import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { sql, getSql } from '@/lib/db';
import { del } from '@vercel/blob';
import { audit } from '@/lib/audit';

// Cron: retention cleanup for expired Libras videos.
// Runs daily (0 3 * * * via vercel.json) or manually via POST with the same secret.
export const maxDuration = 300;

const BATCH_SIZE = 50;
const MAX_BATCHES = 8; // cap per run to stay within function duration limits

function isAuthorized(request: NextRequest): boolean {
    const secret = process.env.CRON_SECRET;
    if (!secret) return false;

    const header = request.headers.get('authorization') || '';
    const provided = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : header;

    // Timing-safe comparison (sha256 digests avoid the length-mismatch throw)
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

    const db = getSql();
    let scanned = 0;
    let deleted = 0;
    let failures = 0;
    const ranAt = new Date().toISOString();

    try {
        for (let batch = 0; batch < MAX_BATCHES; batch++) {
            const rows = await db`
                SELECT id, blob_pathname FROM team_videos
                WHERE expires_at < NOW() AND status != 'deleted'
                ORDER BY expires_at
                LIMIT ${BATCH_SIZE}
            `;

            if (rows.length === 0) break;
            scanned += rows.length;

            for (const row of rows) {
                try {
                    // del() is idempotent — missing blobs are a no-op
                    await del(row.blob_pathname);

                    const updated = await db`
                        UPDATE team_videos
                        SET status = 'deleted', deleted_at = NOW(), deletion_reason = 'retention_policy'
                        WHERE id = ${row.id} AND status != 'deleted'
                        RETURNING id
                    `;

                    if (updated.length > 0) {
                        deleted++;
                        // audit() is internally non-fatal
                        await audit({
                            actorType: 'system',
                            actorLabel: 'cron:cleanup-videos',
                            action: 'video.deleted_retention',
                            targetType: 'video',
                            targetId: row.id,
                            payload: {
                                blobPathname: row.blob_pathname,
                                deletionReason: 'retention_policy',
                            },
                        });
                    }
                } catch (rowError) {
                    failures++;
                    console.error(`[cron:cleanup-videos] Falha ao limpar vídeo ${row.id}:`, rowError);
                }
            }
        }
    } catch (error) {
        console.error('[cron:cleanup-videos] Error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }

    if (failures > 0) {
        console.error(
            `[cron:cleanup-videos] Concluído com ${failures} falha(s) (scanned=${scanned}, deleted=${deleted})`
        );
    }

    return NextResponse.json({
        status: 'success',
        data: { scanned, deleted, failures, ranAt },
    });
}

// GET — scheduled cron trigger
export async function GET(request: NextRequest) {
    return run(request);
}

// POST — manual trigger (same CRON_SECRET auth)
export async function POST(request: NextRequest) {
    return run(request);
}
