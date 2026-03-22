import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { comparePassword, signToken, AUTH_COOKIE_NAME, AUTH_COOKIE_OPTIONS } from '@/lib/auth';
import { loginSchema } from '@/lib/api-types';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        // Support legacy 'senha' field for desktop software backward compatibility
        if (body.senha && !body.password) {
            body.password = body.senha;
        }
        const result = loginSchema.safeParse(body);

        if (!result.success) {
            return NextResponse.json(
                { status: 'error', negado: true, message: result.error.issues[0].message, mensagem: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { email, password } = result.data;

        // Find user in database
        const dbResult = await sql`
            SELECT id, email, password_hash, paid, email_verified
            FROM users
            WHERE LOWER(email) = LOWER(${email})
        `;

        const user = dbResult[0];

        if (!user) {
            return NextResponse.json(
                { status: 'error', negado: true, message: 'Email ou senha incorretos', mensagem: 'Email ou senha incorretos' },
                { status: 401 }
            );
        }

        // Verify password
        const isValidPassword = await comparePassword(password, user.password_hash);
        if (!isValidPassword) {
            return NextResponse.json(
                { status: 'error', negado: true, message: 'Email ou senha incorretos', mensagem: 'Email ou senha incorretos' },
                { status: 401 }
            );
        }

        // Check if email is verified
        if (!user.email_verified) {
            return NextResponse.json(
                { status: 'error', negado: true, message: 'Email não verificado. Verifique sua caixa de entrada.', mensagem: 'Email não verificado. Verifique sua caixa de entrada.' },
                { status: 403 }
            );
        }

        // Generate JWT token
        const token = signToken({ userId: user.id, email: user.email });

        // Create response with cookie
        // Include legacy 'aprovado' field for desktop software backward compatibility
        const response = NextResponse.json({ status: 'success', aprovado: true });
        response.cookies.set(AUTH_COOKIE_NAME, token, AUTH_COOKIE_OPTIONS);

        return response;

    } catch (error) {
        console.error('Login error:', error);
        return NextResponse.json(
            { status: 'error', negado: true, message: 'Erro interno do servidor', mensagem: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
