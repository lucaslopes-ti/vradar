import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { signToken, AUTH_COOKIE_NAME, AUTH_COOKIE_OPTIONS } from '@/lib/auth';
import { verifyEmailSchema } from '@/lib/api-types';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const result = verifyEmailSchema.safeParse(body);

        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { email, code } = result.data;

        // Find user with matching code
        const dbResult = await sql`
            SELECT id, email, verification_code, verification_expires
            FROM users
            WHERE LOWER(email) = LOWER(${email})
              AND email_verified = false
        `;

        const user = dbResult[0];

        if (!user) {
            return NextResponse.json(
                { status: 'error', message: 'Email não encontrado ou já verificado' },
                { status: 404 }
            );
        }

        // Check code
        if (user.verification_code !== code) {
            return NextResponse.json(
                { status: 'error', message: 'Código incorreto' },
                { status: 400 }
            );
        }

        // Check expiry
        if (new Date(user.verification_expires) < new Date()) {
            return NextResponse.json(
                { status: 'error', message: 'Código expirado. Solicite um novo código.' },
                { status: 400 }
            );
        }

        // Mark as verified and clear code
        await sql`
            UPDATE users
            SET email_verified = true, verification_code = NULL, verification_expires = NULL
            WHERE id = ${user.id}
        `;

        // Generate JWT token (auto-login)
        const token = signToken({ userId: user.id, email: user.email });

        // Create response with cookie
        const response = NextResponse.json({ status: 'success' });
        response.cookies.set(AUTH_COOKIE_NAME, token, AUTH_COOKIE_OPTIONS);

        return response;

    } catch (error) {
        console.error('Verify email error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
