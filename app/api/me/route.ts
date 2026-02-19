import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { sql } from '@/lib/db';

export async function GET(request: NextRequest) {
    try {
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

        const result = await sql`
            SELECT id, name, email, paid FROM users WHERE id = ${payload.userId}
        `;

        const user = result[0];
        if (!user) {
            return NextResponse.json(
                { status: 'error', message: 'Usuário não encontrado' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            status: 'success',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                paid: user.paid,
            },
        });

    } catch (error) {
        console.error('Me endpoint error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
