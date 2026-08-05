import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { getStripe } from '@/lib/stripe';
import { verifyPaymentSchema } from '@/lib/api-types';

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
        const result = verifyPaymentSchema.safeParse(body);
        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { session_id } = result.data;

        // Retrieve session from Stripe to verify payment
        const stripe = getStripe();
        const session = await stripe.checkout.sessions.retrieve(session_id);

        // This endpoint confirms product/license (Stripe) payments only.
        // Championship sessions or sessions owned by another user must never
        // mark this user as paid — no UPDATE in those cases.
        const metadata = session.metadata;
        if (metadata?.type !== 'product_license') {
            return NextResponse.json(
                { status: 'error', message: 'Sessão de pagamento inválida' },
                { status: 403 }
            );
        }
        if (!metadata.userId || String(metadata.userId) !== String(payload.userId)) {
            return NextResponse.json(
                { status: 'error', message: 'Sessão de pagamento inválida' },
                { status: 403 }
            );
        }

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
