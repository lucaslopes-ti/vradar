import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { sql } from '@/lib/db';

function isAdmin(email: string): boolean {
    const adminEmails = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map(e => e.trim().toLowerCase())
        .filter(Boolean);
    return adminEmails.includes(email.toLowerCase());
}

async function authenticateAdmin(request: NextRequest) {
    const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

    if (!token) {
        return { error: NextResponse.json({ status: 'error', message: 'Não autenticado' }, { status: 401 }) };
    }

    const payload = verifyToken(token);
    if (!payload) {
        return { error: NextResponse.json({ status: 'error', message: 'Token inválido' }, { status: 401 }) };
    }

    if (!isAdmin(payload.email)) {
        return { error: NextResponse.json({ status: 'error', message: 'Acesso negado' }, { status: 403 }) };
    }

    return { payload };
}

// GET /api/admin/users — List all users
export async function GET(request: NextRequest) {
    try {
        const auth = await authenticateAdmin(request);
        if (auth.error) return auth.error;

        const users = await sql`
            SELECT id, name, email, paid, email_verified, created_at
            FROM users
            ORDER BY created_at DESC
        `;

        return NextResponse.json({ status: 'success', users });
    } catch (error) {
        console.error('Admin users GET error:', error);
        return NextResponse.json({ status: 'error', message: 'Erro interno do servidor' }, { status: 500 });
    }
}

// PATCH /api/admin/users — Update user paid status
export async function PATCH(request: NextRequest) {
    try {
        const auth = await authenticateAdmin(request);
        if (auth.error) return auth.error;

        const body = await request.json();
        const { userId, paid } = body;

        if (!userId || typeof paid !== 'boolean') {
            return NextResponse.json(
                { status: 'error', message: 'userId e paid são obrigatórios' },
                { status: 400 }
            );
        }

        await sql`
            UPDATE users SET paid = ${paid} WHERE id = ${userId}
        `;

        return NextResponse.json({ status: 'success', message: 'Usuário atualizado' });
    } catch (error) {
        console.error('Admin users PATCH error:', error);
        return NextResponse.json({ status: 'error', message: 'Erro interno do servidor' }, { status: 500 });
    }
}
