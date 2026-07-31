import { getResend, EMAIL_FROM } from '@/lib/email';

// ── Shared email templates for the VRadar Cup 2026 championship ──
// All emails use the VRadar branding (indigo #6366f1 on a dark background).

const CHAMPIONSHIP_NAME = 'VRadar Cup 2026';

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function championshipEmailHtml(title: string, contentHtml: string): string {
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1" />
        </head>
        <body style="margin: 0; padding: 0; background-color: #0b0b1a; font-family: Arial, Helvetica, sans-serif; -webkit-font-smoothing: antialiased;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #0b0b1a;">
                <tr>
                    <td align="center" style="padding: 40px 16px;">
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 520px;">
                            <tr>
                                <td align="center" style="padding-bottom: 24px;">
                                    <span style="font-size: 28px; font-weight: bold; color: #6366f1; letter-spacing: 2px;">VRADAR</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="background-color: #1a1a2e; border: 1px solid #2d2d4a; border-radius: 16px; padding: 32px;">
                                    <h1 style="margin: 0 0 16px 0; font-size: 22px; color: #ffffff; font-weight: bold;">${title}</h1>
                                    <div style="font-size: 15px; line-height: 1.7; color: #c7c7d4;">
                                        ${contentHtml}
                                    </div>
                                </td>
                            </tr>
                            <tr>
                                <td align="center" style="padding-top: 24px;">
                                    <span style="font-size: 12px; color: #6b6b7f;">${CHAMPIONSHIP_NAME} &bull; Organizado pela VRadar</span>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>
        </body>
        </html>
    `;
}

/**
 * Sent right after the Stripe payment is confirmed (checkout.session.completed).
 * Tells the captain the registration was received and is awaiting approval.
 */
export async function sendTeamPaymentReceivedEmail(contactEmail: string, teamName: string) {
    const resend = getResend();
    await resend.emails.send({
        from: EMAIL_FROM,
        to: [contactEmail],
        subject: `Inscrição recebida - ${CHAMPIONSHIP_NAME}`,
        html: championshipEmailHtml(
            'Inscrição recebida',
            `
                <p>Olá, capitão do time <strong style="color: #6366f1;">${escapeHtml(teamName)}</strong>!</p>
                <p>Recebemos o pagamento da inscrição do time ${escapeHtml(teamName)} na ${CHAMPIONSHIP_NAME}.</p>
                <p>Sua inscrição está aguardando aprovação da organização.</p>
                <p style="margin-bottom: 0; color: #8a8a9c;">Você receberá um novo e-mail assim que a organização confirmar sua participação.</p>
            `
        ),
    });
}

/**
 * Sent when the admin approves the team.
 */
export async function sendTeamApprovedEmail(contactEmail: string, teamName: string) {
    const resend = getResend();
    await resend.emails.send({
        from: EMAIL_FROM,
        to: [contactEmail],
        subject: `Time aprovado - ${CHAMPIONSHIP_NAME}`,
        html: championshipEmailHtml(
            'Inscrição aprovada!',
            `
                <p>Parabéns! O time <strong style="color: #6366f1;">${escapeHtml(teamName)}</strong> foi aprovado na ${CHAMPIONSHIP_NAME}.</p>
                <p>Preparem o elenco, os horários e os mapas — a competição vai começar!</p>
                <p style="margin-bottom: 0; color: #8a8a9c;">Acompanhe a tabela e a programação dos jogos no site do campeonato.</p>
            `
        ),
    });
}

/**
 * Sent when the admin rejects the team.
 */
export async function sendTeamRejectedEmail(contactEmail: string, teamName: string, reason: string) {
    const resend = getResend();
    await resend.emails.send({
        from: EMAIL_FROM,
        to: [contactEmail],
        subject: `Inscrição recusada - ${CHAMPIONSHIP_NAME}`,
        html: championshipEmailHtml(
            'Inscrição recusada',
            `
                <p>Olá, capitão do time <strong style="color: #6366f1;">${escapeHtml(teamName)}</strong>.</p>
                <p>Infelizmente o time ${escapeHtml(teamName)} não foi aprovado na ${CHAMPIONSHIP_NAME}.</p>
                <p>Motivo: <strong>${escapeHtml(reason)}</strong></p>
                <p style="margin-bottom: 0;">O valor da inscrição será estornado em até <strong>7 dias úteis</strong>.</p>
            `
        ),
    });
}

/**
 * Sent when the admin disqualifies the team.
 */
export async function sendTeamDisqualifiedEmail(contactEmail: string, teamName: string, reason: string) {
    const resend = getResend();
    await resend.emails.send({
        from: EMAIL_FROM,
        to: [contactEmail],
        subject: `Time desclassificado - ${CHAMPIONSHIP_NAME}`,
        html: championshipEmailHtml(
            'Time desclassificado',
            `
                <p>Olá, capitão do time <strong style="color: #6366f1;">${escapeHtml(teamName)}</strong>.</p>
                <p>O time ${escapeHtml(teamName)} foi desclassificado da ${CHAMPIONSHIP_NAME}.</p>
                <p>Motivo: <strong>${escapeHtml(reason)}</strong></p>
                <p style="margin-bottom: 0; color: #8a8a9c;">Em caso de dúvidas, entre em contato com a organização.</p>
            `
        ),
    });
}
