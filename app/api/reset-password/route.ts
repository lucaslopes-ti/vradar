import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { resetPasswordSchema } from '@/lib/api-types';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const result = resetPasswordSchema.safeParse(body);

        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { token, newPassword } = result.data;

        // Find user with valid reset token
        const dbResult = await sql`
            SELECT id FROM users
            WHERE reset_token = ${token}
              AND reset_token_expires > NOW()
        `;

        const user = dbResult[0];

        if (!user) {
            return NextResponse.json(
                { status: 'error', message: 'Link inválido ou expirado. Solicite uma nova recuperação.' },
                { status: 400 }
            );
        }

        // Hash new password and clear token
        const passwordHash = await hashPassword(newPassword);

        await sql`
            UPDATE users
            SET password_hash = ${passwordHash}, reset_token = NULL, reset_token_expires = NULL
            WHERE id = ${user.id}
        `;

        return NextResponse.json({ status: 'success' });

    } catch (error) {
        console.error('Reset password error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
