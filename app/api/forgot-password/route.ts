import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { getResend, EMAIL_FROM } from '@/lib/email';
import { detectLocale } from '@/lib/utils';
import { forgotPasswordSchema } from '@/lib/api-types';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const result = forgotPasswordSchema.safeParse(body);

        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { email } = result.data;

        // Find user
        const dbResult = await sql`
            SELECT id, name FROM users WHERE LOWER(email) = LOWER(${email})
        `;

        const user = dbResult[0];

        // Always return success (don't reveal if email exists)
        if (!user) {
            return NextResponse.json({
                status: 'success',
                message: 'Se este email estiver cadastrado, você receberá instruções para redefinir sua senha.'
            });
        }

        // Generate reset token
        const token = crypto.randomUUID();
        const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

        await sql`
            UPDATE users SET reset_token = ${token}, reset_token_expires = ${expires.toISOString()}
            WHERE id = ${user.id}
        `;

        // Determine the origin and locale for the reset link
        const origin = request.headers.get('origin') || 'https://vradar.com.br';
        const locale = detectLocale(request);
        const resetLink = `${origin}/${locale}/redefinir-senha?token=${token}`;

        // Send email via Resend
        const resend = getResend();
        await resend.emails.send({
            from: EMAIL_FROM,
            to: [email],
            subject: 'Redefinir sua senha - VRadar',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
                    <h2 style="color: #6366f1;">Redefinir Senha</h2>
                    <p>Olá <strong>${user.name || ''}</strong>, recebemos uma solicitação para redefinir sua senha.</p>
                    <p>Clique no botão abaixo para criar uma nova senha:</p>
                    <div style="text-align: center; margin: 32px 0;">
                        <a href="${resetLink}" style="background: #6366f1; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
                            Redefinir Senha
                        </a>
                    </div>
                    <p style="color: #666;">Este link expira em <strong>1 hora</strong>.</p>
                    <p style="color: #999; font-size: 12px;">Se você não solicitou esta redefinição, ignore este email. Sua senha não será alterada.</p>
                </div>
            `,
        });

        return NextResponse.json({
            status: 'success',
            message: 'Se este email estiver cadastrado, você receberá instruções para redefinir sua senha.'
        });

    } catch (error) {
        console.error('Forgot password error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
