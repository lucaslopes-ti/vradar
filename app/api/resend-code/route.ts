import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { getResend, EMAIL_FROM } from '@/lib/email';
import { generateVerificationCode } from '@/lib/utils';
import { resendCodeSchema } from '@/lib/api-types';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const result = resendCodeSchema.safeParse(body);

        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { email } = result.data;

        // Find unverified user
        const dbResult = await sql`
            SELECT id, name FROM users
            WHERE LOWER(email) = LOWER(${email}) AND email_verified = false
        `;

        const user = dbResult[0];

        if (!user) {
            // Don't reveal if email exists - just say success
            return NextResponse.json({ status: 'success' });
        }

        // Generate new code
        const code = generateVerificationCode();
        const expires = new Date(Date.now() + 15 * 60 * 1000);

        await sql`
            UPDATE users SET verification_code = ${code}, verification_expires = ${expires.toISOString()}
            WHERE id = ${user.id}
        `;

        // Send email
        const resend = getResend();
        await resend.emails.send({
            from: EMAIL_FROM,
            to: [email],
            subject: 'Novo código de verificação - VRadar',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
                    <h2 style="color: #6366f1;">Novo Código de Verificação</h2>
                    <p>Olá <strong>${user.name || ''}</strong>, aqui está seu novo código:</p>
                    <div style="background: #1a1a2e; color: #6366f1; font-size: 32px; font-weight: bold; text-align: center; padding: 20px; border-radius: 12px; letter-spacing: 8px; margin: 24px 0;">
                        ${code}
                    </div>
                    <p style="color: #666;">Este código expira em <strong>15 minutos</strong>.</p>
                    <p style="color: #999; font-size: 12px;">Se você não solicitou este código, ignore este email.</p>
                </div>
            `,
        });

        return NextResponse.json({ status: 'success' });

    } catch (error) {
        console.error('Resend code error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro ao reenviar código' },
            { status: 500 }
        );
    }
}
