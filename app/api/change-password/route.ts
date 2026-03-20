import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, AUTH_COOKIE_NAME, hashPassword, comparePassword } from '@/lib/auth';
import { changePasswordSchema } from '@/lib/api-types';
import { sql } from '@/lib/db';

export async function POST(request: NextRequest) {
    try {
        // Verify JWT from cookie
        const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
        if (!token) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const payload = verifyToken(token);
        if (!payload) {
            return NextResponse.json(
                { status: 'error', message: 'Token inválido' },
                { status: 401 }
            );
        }

        // Parse body with Zod
        const body = await request.json();
        const result = changePasswordSchema.safeParse(body);
        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { currentPassword, newPassword } = result.data;

        // Fetch user from DB
        const users = await sql`
            SELECT id, password_hash FROM users WHERE id = ${payload.userId}
        `;

        const user = users[0];
        if (!user) {
            return NextResponse.json(
                { status: 'error', message: 'Usuário não encontrado' },
                { status: 404 }
            );
        }

        // Compare current password with stored hash
        const isMatch = await comparePassword(currentPassword, user.password_hash);
        if (!isMatch) {
            return NextResponse.json(
                { status: 'error', message: 'Senha atual incorreta' },
                { status: 401 }
            );
        }

        // Hash new password and update in DB
        const newHash = await hashPassword(newPassword);
        await sql`
            UPDATE users SET password_hash = ${newHash} WHERE id = ${payload.userId}
        `;

        return NextResponse.json({ status: 'success', message: 'Senha alterada com sucesso' });

    } catch (error) {
        console.error('Change password error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
