import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { getStripe } from '@/lib/stripe';
import { checkoutSchema } from '@/lib/api-types';
import { getPricing } from '@/lib/pricing';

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
        const result = checkoutSchema.safeParse(body);
        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { locale } = result.data;
        const pricing = getPricing(locale);

        const isBRL = locale === 'pt';
        const origin = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://vradar.com.br').replace(/\/+$/, '');

        // Create Stripe Checkout session
        const session = await getStripe().checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: [
                {
                    price_data: {
                        currency: pricing.currency,
                        product_data: {
                            name: 'VRadar - Licença Vitalícia',
                            description: isBRL
                                ? 'Acesso permanente ao VRadar com atualizações gratuitas'
                                : 'Permanent access to VRadar with free updates',
                        },
                        unit_amount: pricing.amount,
                    },
                    quantity: 1,
                },
            ],
            mode: 'payment',
            success_url: `${origin}/${locale}/checkout/sucesso?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${origin}/${locale}/member`,
            customer_email: payload.email,
            metadata: {
                type: 'product_license',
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
