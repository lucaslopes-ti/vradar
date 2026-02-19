import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { Resend } from 'resend';

function generateCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { email } = body;

        if (!email) {
            return NextResponse.json(
                { status: 'error', message: 'Email é obrigatório' },
                { status: 400 }
            );
        }

        // Find unverified user
        const result = await sql`
            SELECT id, name FROM users
            WHERE LOWER(email) = LOWER(${email}) AND email_verified = false
        `;

        const user = result[0];

        if (!user) {
            // Don't reveal if email exists - just say success
            return NextResponse.json({ status: 'success' });
        }

        // Generate new code
        const code = generateCode();
        const expires = new Date(Date.now() + 15 * 60 * 1000);

        await sql`
            UPDATE users SET verification_code = ${code}, verification_expires = ${expires.toISOString()}
            WHERE id = ${user.id}
        `;

        // Send email
        const resend = new Resend(process.env.RESEND_API_KEY);
        await resend.emails.send({
            from: 'VRadar <onboarding@resend.dev>',
            to: [email],
            subject: 'Novo código de verificação - VRadar',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
                    <h2 style="color: #6366f1;">🔐 Novo Código de Verificação</h2>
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
