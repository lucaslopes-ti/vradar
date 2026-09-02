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
 * Sent right after the Mercado Pago payment is confirmed (webhook mercadopago).
 * Confirms the payment AND the team's participation, with the video next step.
 */
export async function sendTeamPaymentReceivedEmail(contactEmail: string, teamName: string) {
    const origin = (process.env.NEXT_PUBLIC_APP_URL || 'https://vradar.com.br').replace(/\/+$/, '');
    const videosUrl = `${origin}/pt/torneio-valorant/videos`;

    const resend = getResend();
    await resend.emails.send({
        from: EMAIL_FROM,
        to: [contactEmail],
        subject: `Pagamento confirmado - ${CHAMPIONSHIP_NAME}`,
        html: championshipEmailHtml(
            'Pagamento confirmado!',
            `
                <p>Olá, capitão do time <strong style="color: #6366f1;">${escapeHtml(teamName)}</strong>!</p>
                <p>Recebemos o pagamento da inscrição do time ${escapeHtml(teamName)} na ${CHAMPIONSHIP_NAME}. Seu time está <strong style="color: #6366f1;">confirmado</strong> e já aparece na lista de participantes do campeonato!</p>

                <div style="background-color: #2d2d4a; border-radius: 8px; padding: 16px; margin: 20px 0;">
                    <p style="margin: 0 0 8px 0; color: #ffffff; font-weight: bold;">🎥 Próximo passo: Envio de vídeos de verificação (Libras)</p>
                    <p style="margin: 0 0 8px 0;">Cada integrante do elenco, incluindo capitão, titulares e reservas, precisa enviar um vídeo curto <strong>se apresentando em Libras</strong> (máximo 60 segundos), para confirmar a identidade de pessoa surda.</p>
                    <p style="margin: 0;">Formato aceito: <strong>MP4</strong> • Tamanho máximo: <strong>50MB</strong></p>
                </div>

                <p style="text-align: center; margin: 24px 0;">
                    <a href="${videosUrl}" style="display: inline-block; background: #6366f1; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold;">Enviar vídeos agora</a>
                </p>

                <p>Envie os vídeos o quanto antes para que a organização possa revisar e validar os jogadores.</p>
                <p style="margin-bottom: 0; color: #8a8a9c;">Boa sorte na competição!</p>
            `
        ),
    });
}

/**
 * Sent when the captain registers with payLater and prefers to pay from their
 * inbox. Confirms the registration and includes the Mercado Pago payment link.
 */
export async function sendTeamPaymentLinkEmail(contactEmail: string, teamName: string, paymentUrl: string) {
    const resend = getResend();
    await resend.emails.send({
        from: EMAIL_FROM,
        to: [contactEmail],
        subject: `Inscrição confirmada - ${CHAMPIONSHIP_NAME}`,
        html: championshipEmailHtml(
            'Inscrição confirmada',
            `
                <p>Olá, capitão do time <strong style="color: #6366f1;">${escapeHtml(teamName)}</strong>!</p>
                <p>O time ${escapeHtml(teamName)} foi inscrito e sua vaga está reservada na ${CHAMPIONSHIP_NAME}.</p>
                <p>Para finalizar a inscrição, basta realizar o pagamento da taxa pelo link abaixo. Você pode fazer isso agora ou mais tarde, direto deste e-mail.</p>

                <p style="text-align: center; margin: 24px 0;">
                    <a href="${escapeHtml(paymentUrl)}" style="display: inline-block; background: #6366f1; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold;">Pagar inscrição agora</a>
                </p>

                <p>A vaga só é garantida após a confirmação do pagamento. Assim que o pagamento for aprovado, você receberá um e-mail de confirmação.</p>
                <p style="margin-bottom: 0; color: #8a8a9c;">Em caso de dúvidas, entre em contato com a organização.</p>
            `
        ),
    });
}

/**
 * Sent when the admin approves the team.
 */
export async function sendTeamApprovedEmail(contactEmail: string, teamName: string) {
    const origin = (process.env.NEXT_PUBLIC_APP_URL || 'https://vradar.com.br').replace(/\/+$/, '');
    const videosUrl = `${origin}/pt/torneio-valorant/videos`;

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

                <div style="background-color: #2d2d4a; border-radius: 8px; padding: 16px; margin: 20px 0;">
                    <p style="margin: 0 0 8px 0; color: #ffffff; font-weight: bold;">🎥 Próximo passo: Envio de vídeos de verificação (Libras)</p>
                    <p style="margin: 0 0 8px 0;">Cada integrante do elenco, incluindo capitão, titulares e reservas, precisa enviar um vídeo curto <strong>se apresentando em Libras</strong> (máximo 60 segundos), para confirmar a identidade de pessoa surda.</p>
                    <p style="margin: 0;">Formato aceito: <strong>MP4</strong> • Tamanho máximo: <strong>50MB</strong></p>
                </div>

                <p style="text-align: center; margin: 24px 0;">
                    <a href="${videosUrl}" style="display: inline-block; background: #6366f1; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold;">Enviar vídeos agora</a>
                </p>

                <p style="color: #8a8a9c; font-size: 13px;">Envie os vídeos o quanto antes para que a organização possa revisar e validar os jogadores.</p>
                <p style="margin-bottom: 0; color: #8a8a9c;">Boa sorte na competição!</p>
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
