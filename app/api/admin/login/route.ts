import { NextRequest, NextResponse } from 'next/server';
import { signAdminToken, ADMIN_COOKIE_NAME, ADMIN_COOKIE_OPTIONS } from '@/lib/auth';
import { adminLoginSchema } from '@/lib/api-types';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const result = adminLoginSchema.safeParse(body);
        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { password } = result.data;

        const adminPassword = process.env.ADMIN_PASSWORD;

        if (!adminPassword) {
            console.error('ADMIN_PASSWORD não configurada no `.env`');
            return NextResponse.json(
                { status: 'error', message: 'Configuração do servidor ausente' },
                { status: 500 }
            );
        }

        if (password !== adminPassword) {
            return NextResponse.json(
                { status: 'error', message: 'Senha incorreta' },
                { status: 401 }
            );
        }

        const token = signAdminToken({ role: 'admin' });

        const response = NextResponse.json({ status: 'success' });
        response.cookies.set(ADMIN_COOKIE_NAME, token, ADMIN_COOKIE_OPTIONS);

        return response;
    } catch (error) {
        console.error('Admin login error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
