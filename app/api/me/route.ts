import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { sql } from '@/lib/db';
import { hasPremiumAccess } from '@/lib/access';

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
            SELECT id, name, email, paid, created_at FROM users WHERE id = ${payload.userId}
        `;

        const user = result[0];
        if (!user) {
            return NextResponse.json(
                { status: 'error', message: 'Usuário não encontrado' },
                { status: 404 }
            );
        }

        const createdAt = new Date(user.created_at);
        const now = new Date();
        const diffTime = now.getTime() - createdAt.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        const trialDaysLeft = Math.max(0, 15 - diffDays);
        const trialActive = trialDaysLeft > 0;

        // Effective premium access: paid OR active championship bonus OR trial
        const access = await hasPremiumAccess(payload.userId);

        return NextResponse.json({
            status: 'success',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                paid: user.paid,
                trialActive: trialActive,
                trialDaysLeft: trialDaysLeft,
                premium: {
                    allowed: access.allowed,
                    source: access.source,
                    expiresAt: access.expiresAt ? access.expiresAt.toISOString() : null,
                },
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
