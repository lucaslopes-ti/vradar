import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { getResend, EMAIL_FROM } from '@/lib/email';
import { generateVerificationCode } from '@/lib/utils';
import { registerSchema } from '@/lib/api-types';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const result = registerSchema.safeParse(body);

        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { name, email, password } = result.data;

        // Check if user already exists
        const existing = await sql`
            SELECT id, email_verified FROM users WHERE LOWER(email) = LOWER(${email})
        `;

        if (existing.length > 0) {
            // If user exists but hasn't verified email, resend code
            if (!existing[0].email_verified) {
                const code = generateVerificationCode();
                const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

                await sql`
                    UPDATE users SET verification_code = ${code}, verification_expires = ${expires.toISOString()}
                    WHERE id = ${existing[0].id}
                `;

                // Send verification email
                const resend = getResend();
                await resend.emails.send({
                    from: EMAIL_FROM,
                    to: [email],
                    subject: 'Código de verificação - VRadar',
                    html: `
                        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
                            <h2 style="color: #6366f1;">Código de Verificação</h2>
                            <p>Seu código de verificação é:</p>
                            <div style="background: #1a1a2e; color: #6366f1; font-size: 32px; font-weight: bold; text-align: center; padding: 20px; border-radius: 12px; letter-spacing: 8px; margin: 24px 0;">
                                ${code}
                            </div>
                            <p style="color: #666;">Este código expira em <strong>15 minutos</strong>.</p>
                            <p style="color: #999; font-size: 12px;">Se você não solicitou este código, ignore este email.</p>
                        </div>
                    `,
                });

                return NextResponse.json({ status: 'verification_required', message: 'Código reenviado para seu email' });
            }

            return NextResponse.json(
                { status: 'error', message: 'Este email já está cadastrado' },
                { status: 409 }
            );
        }

        // Hash password and create user
        const passwordHash = await hashPassword(password);
        const code = generateVerificationCode();
        const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

        await sql`
            INSERT INTO users (name, email, password_hash, paid, email_verified, verification_code, verification_expires)
            VALUES (${name}, ${email}, ${passwordHash}, false, false, ${code}, ${expires.toISOString()})
        `;

        // Send verification email
        const resend = getResend();
        await resend.emails.send({
            from: EMAIL_FROM,
            to: [email],
            subject: 'Código de verificação - VRadar',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
                    <h2 style="color: #6366f1;">Bem-vindo ao VRadar!</h2>
                    <p>Olá <strong>${name}</strong>, seu código de verificação é:</p>
                    <div style="background: #1a1a2e; color: #6366f1; font-size: 32px; font-weight: bold; text-align: center; padding: 20px; border-radius: 12px; letter-spacing: 8px; margin: 24px 0;">
                        ${code}
                    </div>
                    <p style="color: #666;">Este código expira em <strong>15 minutos</strong>.</p>
                    <p style="color: #999; font-size: 12px;">Se você não solicitou este código, ignore este email.</p>
                </div>
            `,
        });

        return NextResponse.json({ status: 'verification_required' });

    } catch (error) {
        console.error('Registration error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
