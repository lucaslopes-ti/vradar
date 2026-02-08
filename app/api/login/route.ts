import { NextRequest, NextResponse } from 'next/server';

// Demo user for testing - in production, this would come from database
const DEMO_USERS = [
    { email: 'demo@vradar.com.br', senha: 'demo123', paid: true },
    { email: 'test@vradar.com.br', senha: 'test123', paid: true },
];

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { email, senha } = body;

        // Validate input
        if (!email || !senha) {
            return NextResponse.json(
                { status: 'negado', mensagem: 'Email e senha são obrigatórios' },
                { status: 400 }
            );
        }

        // Find user (in production, query database)
        const user = DEMO_USERS.find(
            u => u.email.toLowerCase() === email.toLowerCase() && u.senha === senha
        );

        if (!user) {
            return NextResponse.json(
                { status: 'negado', mensagem: 'Email ou senha incorretos' },
                { status: 401 }
            );
        }

        if (!user.paid) {
            return NextResponse.json(
                { status: 'negado', mensagem: 'Pagamento não confirmado' },
                { status: 403 }
            );
        }

        // Success - user authenticated and has paid
        return NextResponse.json({ status: 'aprovado' });

    } catch (error) {
        console.error('Login error:', error);
        return NextResponse.json(
            { status: 'negado', mensagem: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
