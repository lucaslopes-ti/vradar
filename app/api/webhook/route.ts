import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { sql } from '@/lib/db';
import { getStripe } from '@/lib/stripe';
import { getResend, EMAIL_FROM } from '@/lib/email';

export async function POST(request: NextRequest) {
    try {
        const payloadString = await request.text();
        const signature = request.headers.get('stripe-signature');

        if (!signature) {
            return NextResponse.json(
                { error: 'Missing stripe-signature header' },
                { status: 400 }
            );
        }

        let event: Stripe.Event;

        try {
            event = getStripe().webhooks.constructEvent(payloadString, signature, process.env.STRIPE_WEBHOOK_SECRET!);
        } catch (err) {
            console.error('Webhook signature verification failed:', err);
            return NextResponse.json(
                { error: 'Webhook signature verification failed' },
                { status: 400 }
            );
        }

        // This webhook is signed exclusively for product/license (Stripe) payments.
        // Championship team registrations are paid exclusively via Mercado Pago and
        // are confirmed by /api/webhook/mercadopago — never by this endpoint.
        if (event.type === 'checkout.session.completed') {
            const session = event.data.object as Stripe.Checkout.Session;

            // Only accept product license checkouts (see app/api/checkout/route.ts).
            if (session.metadata?.type !== 'product_license') {
                console.log(
                    `Ignoring checkout session ${session.id} (metadata.type=${session.metadata?.type || 'none'})`
                );
                return NextResponse.json({ received: true });
            }

            const userId = session.metadata?.userId;
            const customerId = session.customer as string;
            const sessionId = session.id;

            if (!userId || Number.isNaN(Number(userId))) {
                console.error('Invalid or missing userId in session metadata:', session.id);
            } else {
                // Update user as paid
                await sql`
                    UPDATE users
                    SET paid = true,
                        stripe_customer_id = ${customerId || null},
                        stripe_session_id = ${sessionId}
                    WHERE id = ${parseInt(userId)}
                `;

                console.log(`Payment confirmed for user ${userId}`);

                // Send purchase notification email to support
                try {
                    const resend = getResend();
                    await resend.emails.send({
                        from: EMAIL_FROM,
                        to: 'vradar.oficial@gmail.com',
                        subject: 'Nova Compra Confirmada - VRadar',
                        html: `
                            <h1>Nova Compra VRadar</h1>
                            <p>Um usuário acabou de concluir uma compra!</p>
                            <ul>
                                <li><strong>User ID:</strong> ${userId}</li>
                                <li><strong>Stripe Customer ID:</strong> ${customerId || 'N/A'}</li>
                                <li><strong>Stripe Session ID:</strong> ${sessionId}</li>
                            </ul>
                        `
                    });
                    console.log('Purchase notification email sent to vradar.oficial@gmail.com');
                } catch (emailError) {
                    console.error('Failed to send purchase notification email:', emailError);
                }
            }
        }

        return NextResponse.json({ received: true });

    } catch (error) {
        console.error('Webhook error:', error);
        return NextResponse.json(
            { error: 'Webhook handler failed' },
            { status: 500 }
        );
    }
}
