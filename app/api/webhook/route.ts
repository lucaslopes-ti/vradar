import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { sql } from '@/lib/db';
import { getStripe } from '@/lib/stripe';
import { getResend, EMAIL_FROM } from '@/lib/email';
import { sendTeamPaymentReceivedEmail } from '@/app/api/championship/team-emails';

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

            // ── VRadar Cup 2026 team registration payment ──
            if (session.metadata?.type === 'championship_team') {
                const teamId = session.metadata?.teamId;

                if (!teamId || Number.isNaN(Number(teamId))) {
                    console.error('[championship] Invalid or missing teamId in session metadata:', session.id);
                } else {
                    const teams = await sql`
                        SELECT id, name, contact_email FROM teams WHERE id = ${parseInt(teamId)}
                    `;
                    const team = teams[0];

                    if (!team) {
                        console.error(`[championship] Team ${teamId} not found for session ${session.id}`);
                    } else {
                        const paymentIntentId =
                            typeof session.payment_intent === 'string' ? session.payment_intent : null;

                        await sql`
                            UPDATE teams
                            SET payment_status = 'paid',
                                paid_at = NOW(),
                                stripe_payment_intent_id = ${paymentIntentId},
                                status = 'pending_approval',
                                updated_at = NOW()
                            WHERE id = ${team.id}
                              AND payment_status = 'pending'
                        `;

                        console.log(`[championship] Payment confirmed for team ${team.id}`);

                        // Send confirmation email to the captain
                        try {
                            await sendTeamPaymentReceivedEmail(team.contact_email, team.name);
                            console.log(`[championship] Payment confirmation email sent to ${team.contact_email}`);
                        } catch (emailError) {
                            console.error(`[championship] Failed to send payment confirmation email for team ${team.id}:`, emailError);
                        }
                    }
                }

                return NextResponse.json({ received: true });
            }

            // ── Existing user payment logic ──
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

        // ── Championship team checkout that was abandoned or failed ──
        // No DB change needed: the team stays as pending_payment so the captain can retry.
        if (event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') {
            const session = event.data.object as Stripe.Checkout.Session;

            if (session.metadata?.type === 'championship_team') {
                const teamId = session.metadata?.teamId;
                console.log(`[championship] Checkout session ${event.type} for team ${teamId || 'unknown'} (session ${session.id})`);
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
