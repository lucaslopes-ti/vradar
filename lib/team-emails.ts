import { getResend, EMAIL_FROM } from '@/lib/email';

// ── Email helpers for the video Libras verification and VRadar bonus flow ──
// Templates are intentionally simple (h1/p/a only — no template libs).
// All send functions catch their own errors and log them so a failing email
// never breaks the main operation that triggered it.

type Locale = 'pt' | 'en';

const SUBJECTS: Record<Locale, Record<string, string>> = {
    pt: {
        videoApproved: 'Vídeo aprovado! Seu acesso VRadar está liberado',
        videoRejected: 'Vídeo rejeitado - ação necessária',
        captainUpdate: 'Atualização de vídeos do time',
        bonusGranted: 'Bônus VRadar liberado - defina sua senha',
    },
    en: {
        videoApproved: 'Video approved! Your VRadar access is unlocked',
        videoRejected: 'Video rejected - action needed',
        captainUpdate: 'Team video update',
        bonusGranted: 'VRadar bonus unlocked - set your password',
    },
};

function escapeHtml(value: unknown): string {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatDate(value: Date | string | number | null | undefined): string {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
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
            VRadar &bull; <a href="https://vradar.com.br" style="color:#6366f1;">vradar.com.br</a>
        </p>
    </div>
</body>
</html>`;
}

function linkButton(href: string, label: string): string {
    return `<a href="${escapeHtml(href)}" style="display:inline-block;background:#6366f1;color:#ffffff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:bold;">${escapeHtml(label)}</a>`;
}

/**
 * Generate the "set password" URL for a shadow account created by the admin
 * video approval flow (uses the same reset token flow as forgot-password).
 */
export function getSetPasswordUrl(token: string, locale: Locale = 'pt'): string {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'https://vradar.com.br';
    return `${base}/${locale}/redefinir-senha?token=${encodeURIComponent(token)}`;
}

/**
 * Sent to the player when the admin approves their Libras video.
 */
export async function sendVideoApprovedEmail(
    to: string,
    playerName: string,
    championshipName: string,
    bonusExpiresAt: Date | string | null | undefined,
    locale: Locale = 'pt'
) {
    try {
        const resend = getResend();
        await resend.emails.send({
            from: EMAIL_FROM,
            to: [to],
            subject: locale === 'en'
                ? `${SUBJECTS.en.videoApproved} - ${championshipName}`
                : `${SUBJECTS.pt.videoApproved} - ${championshipName}`,
            html: simpleEmailHtml(
                locale === 'en' ? 'Video approved!' : 'Vídeo aprovado!',
                locale === 'en'
                    ? `
                        <p>Hi, ${escapeHtml(playerName)}!</p>
                        <p>Your Libras verification video has been <strong>approved</strong> for ${escapeHtml(championshipName)}.</p>
                        <p>As a bonus, your VRadar Premium access is valid for the duration of the tournament, until <strong>${escapeHtml(formatDate(bonusExpiresAt))}</strong>.</p>
                        <p style="margin-bottom:0;">Good luck in the competition!</p>
                    `
                    : `
                        <p>Olá, ${escapeHtml(playerName)}!</p>
                        <p>Seu vídeo de verificação em Libras foi <strong>aprovado</strong> para o ${escapeHtml(championshipName)}.</p>
                        <p>Como bônus, seu acesso VRadar Premium é válido durante o torneio, até <strong>${escapeHtml(formatDate(bonusExpiresAt))}</strong>.</p>
                        <p style="margin-bottom:0;">Boa sorte na competição!</p>
                    `
            ),
        });
    } catch (error) {
        console.error(`[email] sendVideoApprovedEmail failed for ${to}:`, error);
    }
}

/**
 * Sent to the player when the admin rejects their Libras video.
 */
export async function sendVideoRejectedEmail(
    to: string,
    playerName: string,
    reason: string,
    resubmitUrl: string,
    locale: Locale = 'pt'
) {
    try {
        const resend = getResend();
        await resend.emails.send({
            from: EMAIL_FROM,
            to: [to],
            subject: locale === 'en' ? SUBJECTS.en.videoRejected : SUBJECTS.pt.videoRejected,
            html: simpleEmailHtml(
                locale === 'en' ? 'Video rejected' : 'Vídeo rejeitado',
                locale === 'en'
                    ? `
                        <p>Hi, ${escapeHtml(playerName)}.</p>
                        <p>Unfortunately your Libras verification video was <strong>rejected</strong>.</p>
                        <p>Reason: <strong>${escapeHtml(reason)}</strong></p>
                        <p>Please record a new video and submit it again through your team page:</p>
                        <p>${linkButton(resubmitUrl, 'Submit a new video')}</p>
                        <p style="margin-bottom:0;">If you have any questions, contact the organization.</p>
                    `
                    : `
                        <p>Olá, ${escapeHtml(playerName)}.</p>
                        <p>Infelizmente seu vídeo de verificação em Libras foi <strong>rejeitado</strong>.</p>
                        <p>Motivo: <strong>${escapeHtml(reason)}</strong></p>
                        <p>Grave um novo vídeo e envie novamente pela página do seu time:</p>
                        <p>${linkButton(resubmitUrl, 'Enviar novo vídeo')}</p>
                        <p style="margin-bottom:0;">Em caso de dúvidas, entre em contato com a organização.</p>
                    `
            ),
        });
    } catch (error) {
        console.error(`[email] sendVideoRejectedEmail failed for ${to}:`, error);
    }
}

/**
 * Sent to the captain whenever any video of the team gets a decision.
 */
export async function sendCaptainVideoUpdateEmail(
    to: string,
    captainName: string,
    teamName: string,
    summary: string,
    locale: Locale = 'pt'
) {
    try {
        const resend = getResend();
        await resend.emails.send({
            from: EMAIL_FROM,
            to: [to],
            subject: locale === 'en'
                ? `${SUBJECTS.en.captainUpdate} - ${teamName}`
                : `${SUBJECTS.pt.captainUpdate} - ${teamName}`,
            html: simpleEmailHtml(
                locale === 'en' ? 'Team video update' : 'Atualização de vídeos do time',
                locale === 'en'
                    ? `
                        <p>Hi, ${escapeHtml(captainName)}.</p>
                        <p>There is an update on the videos of team <strong>${escapeHtml(teamName)}</strong>:</p>
                        <p><strong>${escapeHtml(summary)}</strong></p>
                        <p style="margin-bottom:0;">Check your team page for more details.</p>
                    `
                    : `
                        <p>Olá, ${escapeHtml(captainName)}.</p>
                        <p>Houve uma atualização nos vídeos do time <strong>${escapeHtml(teamName)}</strong>:</p>
                        <p><strong>${escapeHtml(summary)}</strong></p>
                        <p style="margin-bottom:0;">Acesse a página do seu time para mais detalhes.</p>
                    `
            ),
        });
    } catch (error) {
        console.error(`[email] sendCaptainVideoUpdateEmail failed for ${to}:`, error);
    }
}

/**
 * Sent when the VRadar bonus is activated for a player (e.g. shadow account
 * created during admin video approval). Includes a link to set a password.
 */
export async function sendBonusGrantedEmail(
    to: string,
    playerName: string,
    championshipName: string,
    expiresAt: Date | string | null | undefined,
    setPasswordUrl: string,
    locale: Locale = 'pt'
) {
    try {
        const resend = getResend();
        await resend.emails.send({
            from: EMAIL_FROM,
            to: [to],
            subject: locale === 'en' ? SUBJECTS.en.bonusGranted : SUBJECTS.pt.bonusGranted,
            html: simpleEmailHtml(
                locale === 'en' ? 'VRadar bonus unlocked!' : 'Bônus VRadar liberado!',
                locale === 'en'
                    ? `
                        <p>Congratulations, ${escapeHtml(playerName)}!</p>
                        <p>For having your video approved for ${escapeHtml(championshipName)}, you earned a <strong>VRadar bonus</strong>.</p>
                        <p>Your Premium access is valid for the duration of the tournament, until <strong>${escapeHtml(formatDate(expiresAt))}</strong>.</p>
                        <p>To finish setting up your account, define your password:</p>
                        <p>${linkButton(setPasswordUrl, 'Set my password')}</p>
                        <p style="margin-bottom:0;">This link expires in 7 days.</p>
                    `
                    : `
                        <p>Parabéns, ${escapeHtml(playerName)}!</p>
                        <p>Por ter seu vídeo aprovado no ${escapeHtml(championshipName)}, você ganhou o <strong>bônus VRadar</strong>.</p>
                        <p>Seu acesso Premium é válido durante o torneio, até <strong>${escapeHtml(formatDate(expiresAt))}</strong>.</p>
                        <p>Para concluir a criação da sua conta, defina sua senha:</p>
                        <p>${linkButton(setPasswordUrl, 'Definir minha senha')}</p>
                        <p style="margin-bottom:0;">Este link expira em 7 dias.</p>
                    `
            ),
        });
    } catch (error) {
        console.error(`[email] sendBonusGrantedEmail failed for ${to}:`, error);
    }
}
