import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { adminUserPatchSchema } from '@/lib/api-types';

function authenticateAdmin(request: NextRequest) {
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;

    if (!token || !verifyAdminToken(token)) {
        return { error: NextResponse.json({ status: 'error', message: 'Não autenticado' }, { status: 401 }) };
    }
    return { success: true };
}

// GET /api/admin/users — List all users
export async function GET(request: NextRequest) {
    try {
        const auth = authenticateAdmin(request);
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
        const auth = authenticateAdmin(request);
        if (auth.error) return auth.error;

        const body = await request.json();
        const result = adminUserPatchSchema.safeParse(body);
        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { userId, paid } = result.data;

        await sql`
            UPDATE users SET paid = ${paid} WHERE id = ${userId}
        `;

        return NextResponse.json({ status: 'success', message: 'Usuário atualizado' });
    } catch (error) {
        console.error('Admin users PATCH error:', error);
        return NextResponse.json({ status: 'error', message: 'Erro interno do servidor' }, { status: 500 });
    }
}
