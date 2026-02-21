import { NextRequest, NextResponse } from 'next/server';

export const ADMIN_COOKIE_NAME = 'vradar_admin_token';
export const ADMIN_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: '/',
};

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { password } = body;

        if (!password) {
            return NextResponse.json(
                { status: 'error', message: 'Senha é obrigatória' },
                { status: 400 }
            );
        }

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

        // Senha bateu - cria "token" simples pro admin (pode ser o própio valor, ou hash
        // Mas como é apenas 1 admin, usamos "authenticated"
        const token = 'authenticated';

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
