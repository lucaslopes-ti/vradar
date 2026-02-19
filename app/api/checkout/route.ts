import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';

function getStripe() {
    return new Stripe(process.env.STRIPE_SECRET_KEY!, {
        apiVersion: '2026-01-28.clover',
    });
}
export async function POST(request: NextRequest) {
    try {
        // Check for auth token
        const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

        if (!token) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        // Verify token
        const payload = verifyToken(token);
        if (!payload) {
            return NextResponse.json(
                { status: 'error', message: 'Token inválido' },
                { status: 401 }
            );
        }

        const body = await request.json();
        const { locale = 'pt' } = body;

        // Determine pricing based on locale
        const isBRL = locale === 'pt';
        const currency = isBRL ? 'brl' : 'usd';
        const unitAmount = isBRL ? 7900 : 2000; // R$79 (promo) or $20 in cents

        const origin = request.headers.get('origin') || 'https://vradar.com.br';

        // Payment methods: card + boleto for Brazil, card only for international
        const paymentMethodTypes: ('card' | 'boleto')[] = isBRL
            ? ['card', 'boleto']
            : ['card'];

        // Create Stripe Checkout session
        const session = await getStripe().checkout.sessions.create({
            payment_method_types: paymentMethodTypes,
            line_items: [
                {
                    price_data: {
                        currency,
                        product_data: {
                            name: 'VRadar - Licença Vitalícia',
                            description: isBRL
                                ? 'Acesso permanente ao VRadar com atualizações gratuitas'
                                : 'Permanent access to VRadar with free updates',
                        },
                        unit_amount: unitAmount,
                    },
                    quantity: 1,
                },
            ],
            mode: 'payment',
            success_url: `${origin}/${locale}/checkout/sucesso?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${origin}/${locale}/member`,
            customer_email: payload.email,
            metadata: {
                userId: payload.userId.toString(),
                email: payload.email,
            },
        });

        return NextResponse.json({ url: session.url });

    } catch (error) {
        console.error('Checkout error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro ao criar sessão de pagamento' },
            { status: 500 }
        );
    }
}
