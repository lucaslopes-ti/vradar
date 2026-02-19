import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { hashPassword, signToken, AUTH_COOKIE_NAME, AUTH_COOKIE_OPTIONS } from '@/lib/auth';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { name, email, password } = body;

        // Validate input
        if (!name || !email || !password) {
            return NextResponse.json(
                { status: 'error', message: 'Todos os campos são obrigatórios' },
                { status: 400 }
            );
        }

        if (password.length < 6) {
            return NextResponse.json(
                { status: 'error', message: 'A senha deve ter pelo menos 6 caracteres' },
                { status: 400 }
            );
        }

        // Check if user already exists
        const existing = await sql`
            SELECT id FROM users WHERE LOWER(email) = LOWER(${email})
        `;

        if (existing.length > 0) {
            return NextResponse.json(
                { status: 'error', message: 'Este email já está cadastrado' },
                { status: 409 }
            );
        }

        // Hash password and create user
        const passwordHash = await hashPassword(password);

        const result = await sql`
            INSERT INTO users (name, email, password_hash, paid)
            VALUES (${name}, ${email}, ${passwordHash}, false)
            RETURNING id, email
        `;

        const user = result[0];

        // Generate JWT token (auto-login)
        const token = signToken({ userId: user.id, email: user.email });

        // Create response with cookie
        const response = NextResponse.json({ status: 'success' });
        response.cookies.set(AUTH_COOKIE_NAME, token, AUTH_COOKIE_OPTIONS);

        return response;

    } catch (error) {
        console.error('Registration error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
