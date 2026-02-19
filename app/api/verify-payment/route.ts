import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { sql } from '@/lib/db';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';

function getStripe() {
    return new Stripe(process.env.STRIPE_SECRET_KEY!, {
        apiVersion: '2026-01-28.clover',
    });
}

export async function POST(request: NextRequest) {
    try {
        const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
        if (!token) {
            return NextResponse.json({ status: 'error', message: 'Não autenticado' }, { status: 401 });
        }

        const payload = verifyToken(token);
        if (!payload) {
            return NextResponse.json({ status: 'error', message: 'Token inválido' }, { status: 401 });
        }

        const body = await request.json();
        const { session_id } = body;

        if (!session_id) {
            return NextResponse.json({ status: 'error', message: 'session_id é obrigatório' }, { status: 400 });
        }

        // Retrieve session from Stripe to verify payment
        const stripe = getStripe();
        const session = await stripe.checkout.sessions.retrieve(session_id);

        if (session.payment_status === 'paid') {
            const customerId = session.customer as string;

            // Update user as paid
            await sql`
                UPDATE users
                SET paid = true,
                    stripe_customer_id = ${customerId || null},
                    stripe_session_id = ${session_id}
                WHERE id = ${payload.userId}
            `;

            return NextResponse.json({ status: 'success', paid: true });
        }

        return NextResponse.json({ status: 'pending', paid: false });

    } catch (error) {
        console.error('Verify payment error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro ao verificar pagamento' },
            { status: 500 }
        );
    }
}
