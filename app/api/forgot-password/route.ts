import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { email } = body;

        if (!email) {
            return NextResponse.json(
                { status: 'error', message: 'Email é obrigatório' },
                { status: 400 }
            );
        }

        // In production, this would:
        // 1. Check if email exists in database
        // 2. Generate a password reset token
        // 3. Send email with reset link

        // For now, we'll simulate success
        console.log(`Password reset requested for: ${email}`);

        return NextResponse.json({
            status: 'success',
            message: 'Se este email estiver cadastrado, você receberá instruções para redefinir sua senha.'
        });

    } catch (error) {
        console.error('Forgot password error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
