import { getResend, EMAIL_FROM } from '@/lib/email';

// ── Admin notification emails for the VRadar Cup 2026 championship ──
// Sent to the addresses in process.env.ADMIN_EMAILS (comma-separated,
// e.g. "admin@vradar.com.br"). All sends happen OUTSIDE DB transactions,
// catch their own errors and log them so a failing email never breaks the
// operation that triggered it. All templates are PT-only, simple (h1/p/a)
// and use the VRadar branding (indigo #6366f1 on a dark background).

const CHAMPIONSHIP_NAME = 'VRadar Cup 2026';

function escapeHtml(value: unknown): string {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function simpleEmailHtml(title: string, contentHtml: string): string {
    return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body style="margin:0;padding:0;background-color:#0b0b1a;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:520px;margin:0 auto;padding:40px 16px;">
        <h1 style="text-align:center;color:#6366f1;font-size:26px;letter-spacing:2px;margin:0 0 24px;">VRADAR</h1>
        <div style="background-color:#1a1a2e;border:1px solid #2d2d4a;border-radius:16px;padding:32px;">
            <h1 style="margin:0 0 16px;font-size:22px;color:#ffffff;">${title}</h1>
            <div style="font-size:15px;line-height:1.7;color:#c7c7d4;">
                ${contentHtml}
            </div>
        </div>
        <p style="text-align:center;color:#6b6b7f;font-size:12px;margin-top:24px;">
            ${CHAMPIONSHIP_NAME} &bull; <a href="https://vradar.com.br" style="color:#6366f1;">vradar.com.br</a>
        </p>
    </div>
</body>
</html>`;
}

function linkButton(href: string, label: string): string {
    return `<a href="${escapeHtml(href)}" style="display:inline-block;background:#6366f1;color:#ffffff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:bold;">${escapeHtml(label)}</a>`;
}

/** Parse the ADMIN_EMAILS env var (comma-separated) into a trimmed list. */
function getAdminEmails(): string[] {
    const raw = process.env.ADMIN_EMAILS || '';
    return raw.split(',').map(e => e.trim()).filter(Boolean);
}

/** Absolute link to the championship admin panel. */
function adminPageUrl(): string {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'https://vradar.com.br';
    return `${base.replace(/\/+$/, '')}/admin/campeonato`;
}

/**
 * Sent when a team pays the registration fee and is waiting for admin approval.
 */
export async function sendTeamPendingApprovalEmail(teamName: string, teamId: number, captainEmail: string) {
    const adminEmails = getAdminEmails();
    if (adminEmails.length === 0) {
        console.warn('[email] sendTeamPendingApprovalEmail: ADMIN_EMAILS not configured, skipping notification.');
        return;
    }
    try {
        const resend = getResend();
        await resend.emails.send({
            from: EMAIL_FROM,
            to: adminEmails,
            subject: 'VRadar Cup — Novo time pendente de aprovação',
            html: simpleEmailHtml(
                'Novo time aguardando aprovação',
                `
                    <p>O time <strong style="color:#6366f1;">${escapeHtml(teamName)}</strong> pagou a inscrição e está aguardando aprovação.</p>
                    <p>Time #${escapeHtml(teamId)} &bull; Capitão: <strong>${escapeHtml(captainEmail)}</strong></p>
                    <p>${linkButton(adminPageUrl(), 'Revisar no painel admin')}</p>
                    <p style="margin-bottom:0;">Acesse o painel para aprovar ou recusar a inscrição.</p>
                `
            ),
        });
    } catch (error) {
        console.error(`[email] sendTeamPendingApprovalEmail failed for team ${teamName}:`, error);
    }
}

/**
 * Sent when a player uploads a video that is waiting for admin review.
 */
export async function sendVideoPendingReviewEmail(teamName: string, playerName: string, videoId: number) {
    const adminEmails = getAdminEmails();
    if (adminEmails.length === 0) {
        console.warn('[email] sendVideoPendingReviewEmail: ADMIN_EMAILS not configured, skipping notification.');
        return;
    }
    try {
        const resend = getResend();
        await resend.emails.send({
            from: EMAIL_FROM,
            to: adminEmails,
            subject: 'VRadar Cup — Novo vídeo para revisar',
            html: simpleEmailHtml(
                'Novo vídeo para revisar',
                `
                    <p><strong style="color:#6366f1;">${escapeHtml(playerName)}</strong> do time <strong>${escapeHtml(teamName)}</strong> enviou um vídeo (vídeo #${escapeHtml(videoId)}) e está aguardando revisão.</p>
                    <p>${linkButton(adminPageUrl(), 'Revisar no painel admin')}</p>
                    <p style="margin-bottom:0;">Acesse o painel para aprovar ou recusar o vídeo.</p>
                `
            ),
        });
    } catch (error) {
        console.error(`[email] sendVideoPendingReviewEmail failed for video ${videoId}:`, error);
    }
}

/**
 * Daily digest of everything waiting for admin action. Skips sending (with a
 * log) when nothing is pending, so admins are never notified of an empty list.
 */
export async function sendDailyPendingSummaryEmail(
    pendingTeams: Array<{ name: string; id: number }>,
    pendingVideos: Array<{ teamName: string; playerName: string; videoId: number }>
) {
    if (pendingTeams.length === 0 && pendingVideos.length === 0) {
        console.warn('[email] sendDailyPendingSummaryEmail: nothing pending, skipping.');
        return;
    }

    const adminEmails = getAdminEmails();
    if (adminEmails.length === 0) {
        console.warn('[email] sendDailyPendingSummaryEmail: ADMIN_EMAILS not configured, skipping notification.');
        return;
    }

    const teamItems = pendingTeams.length > 0
        ? `<ul style="margin:8px 0 16px;padding-left:20px;">
            ${pendingTeams.map(t => `<li><strong>${escapeHtml(t.name)}</strong> (time #${escapeHtml(t.id)})</li>`).join('\n')}
        </ul>`
        : `<p style="margin:8px 0 16px;">Nenhum time pendente. Tudo certo!</p>`;

    const videoItems = pendingVideos.length > 0
        ? `<ul style="margin:8px 0 16px;padding-left:20px;">
            ${pendingVideos.map(v => `<li><strong>${escapeHtml(v.playerName)}</strong> do time ${escapeHtml(v.teamName)} (vídeo #${escapeHtml(v.videoId)})</li>`).join('\n')}
        </ul>`
        : `<p style="margin:8px 0 16px;">Nenhum vídeo pendente. Tudo certo!</p>`;

    try {
        const resend = getResend();
        await resend.emails.send({
            from: EMAIL_FROM,
            to: adminEmails,
            subject: `VRadar Cup — Resumo diário: ${pendingTeams.length} times e ${pendingVideos.length} vídeos pendentes`,
            html: simpleEmailHtml(
                'Resumo diário de pendências',
                `
                    <p>Resumo diário de itens aguardando ação da organização:</p>
                    <p style="margin:16px 0 4px;color:#ffffff;font-weight:bold;">Times pendentes de aprovação (${pendingTeams.length})</p>
                    ${teamItems}
                    <p style="margin:16px 0 4px;color:#ffffff;font-weight:bold;">Vídeos pendentes de revisão (${pendingVideos.length})</p>
                    ${videoItems}
                    <p>${linkButton(adminPageUrl(), 'Abrir painel admin')}</p>
                    <p style="margin-bottom:0;">Acesse o painel para resolver as pendências.</p>
                `
            ),
        });
    } catch (error) {
        console.error('[email] sendDailyPendingSummaryEmail failed:', error);
    }
}
