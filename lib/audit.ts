import { sql } from '@/lib/db';

export interface AuditEntry {
    action: string;
    targetType: string;
    targetId: number;
    actorType: 'admin' | 'user' | 'system';
    actorUserId?: number | null;
    /** Alias for actor user id used by some call sites. */
    actorId?: number | null;
    /** Human-readable actor label. Admins are not users rows → use 'admin'. */
    actorLabel?: string;
    ip?: string;
    userAgent?: string;
    payload?: Record<string, unknown>;
}

/**
 * Audit helper. Writes to `audit_logs` (table created by the schema fixer).
 * Non-fatal by design: failures are logged and swallowed so auditing never
 * breaks a request.
 */
export async function audit(entry: AuditEntry): Promise<void> {
    try {
        await sql`
            INSERT INTO audit_logs (
                action,
                target_type,
                target_id,
                payload,
                actor_type,
                actor_user_id,
                actor_label,
                ip,
                user_agent
            )
            VALUES (
                ${entry.action},
                ${entry.targetType},
                ${entry.targetId},
                ${JSON.stringify(entry.payload ?? {})},
                ${entry.actorType},
                ${entry.actorUserId ?? entry.actorId ?? null},
                ${entry.actorLabel ?? null},
                ${entry.ip ?? null},
                ${entry.userAgent ?? null}
            )
        `;
    } catch (error) {
        console.error('[audit] failed to record audit entry:', error);
    }
}
