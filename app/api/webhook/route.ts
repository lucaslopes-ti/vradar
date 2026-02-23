import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { sql } from '@/lib/db';

function getStripe() {
    return new Stripe(process.env.STRIPE_SECRET_KEY!, {
        apiVersion: '2026-01-28.clover',
    });
}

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

        // Handle the event
        if (event.type === 'checkout.session.completed') {
            const session = event.data.object as Stripe.Checkout.Session;

            const userId = session.metadata?.userId;
            const customerId = session.customer as string;
            const sessionId = session.id;

            if (userId) {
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
                    const { Resend } = await import('resend');
                    const resend = new Resend(process.env.RESEND_API_KEY);
                    await resend.emails.send({
                        from: 'VRadar <onboarding@resend.dev>',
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

            } else {
                console.error('No userId in session metadata:', session.id);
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
