import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { getMercadoPago } from '@/lib/mercadopago';
import { sendTeamPaymentReceivedEmail } from '@/app/api/championship/team-emails';
import { Payment, WebhookSignatureValidator } from 'mercadopago';

export const runtime = 'nodejs';

const WEBHOOK_TOLERANCE_SECONDS = 300;

interface MpNotificationBody {
    type?: string;
    data?: { id?: unknown };
}

/**
 * Mercado Pago Checkout Pro payments carry the originating preference id inside
 * `metadata.preference_id` (some API responses also expose it at the top level).
 */
function getPreferenceId(payment: unknown): string | undefined {
    const meta = (payment as { metadata?: { preference_id?: unknown } }).metadata;
    if (meta?.preference_id) return String(meta.preference_id);
    const topLevel = (payment as { preference_id?: unknown }).preference_id;
    if (topLevel) return String(topLevel);
    return undefined;
}

export async function POST(request: NextRequest) {
    try {
        const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
        if (!secret) {
            console.error('[championship] MERCADOPAGO_WEBHOOK_SECRET is not configured');
            return NextResponse.json(
                { error: 'Webhook not configured' },
                { status: 500 }
            );
        }

        const url = new URL(request.url);
        const dataId = url.searchParams.get('data.id');

        // Verify the HMAC signature BEFORE processing or reading anything else.
        try {
            WebhookSignatureValidator.validate({
                xSignature: request.headers.get('x-signature'),
                xRequestId: request.headers.get('x-request-id'),
                dataId: (dataId ?? '').toLowerCase(),
                secret,
                toleranceSeconds: WEBHOOK_TOLERANCE_SECONDS,
            });
        } catch (sigError) {
            console.error('[championship] Invalid MP webhook signature:', sigError);
            return NextResponse.json(
                { error: 'Invalid signature' },
                { status: 401 }
            );
        }

        // Read the body exactly once, robustly. Query params (type/data.id) are the
        // official source; the body is only a fallback AFTER the signature passed.
        let bodyText = '';
        try {
            bodyText = await request.text();
        } catch (readError) {
            console.error('[championship] Failed to read MP webhook body:', readError);
        }

        let body: MpNotificationBody | null = null;
        if (bodyText) {
            try {
                body = JSON.parse(bodyText) as MpNotificationBody;
            } catch {
                body = null;
            }
        }

        const action = url.searchParams.get('type') || body?.type;
        const bodyDataId = body?.data?.id;
        const paymentId = dataId
            ?? (bodyDataId !== undefined && bodyDataId !== null ? String(bodyDataId) : null);

        // Irrelevant notifications (non-payment or missing id) are acknowledged
        // gracefully instead of failing with a 500.
        if (action !== 'payment' || !paymentId) {
            return NextResponse.json({ received: true });
        }

        // Confirm the Payment via the Mercado Pago API.
        const { config } = getMercadoPago();
        const paymentClient = new Payment(config);
        const payment = await paymentClient.get({ id: paymentId });

        // Only approved payments mark a team as paid.
        if (payment.status !== 'approved') {
            console.log(`[championship] MP payment ${paymentId} not approved (status=${payment.status || 'unknown'}); ignoring.`);
            return NextResponse.json({ received: true });
        }

        // external_reference is the teamId.
        const externalReference = payment.external_reference;
        if (!externalReference || !/^\d+$/.test(externalReference)) {
            console.error(`[championship] Invalid or missing external_reference (teamId) in MP payment ${paymentId}`);
            return NextResponse.json({ received: true });
        }
        const teamId = parseInt(externalReference, 10);

        // Find the team and its championship (single source of truth for the fee).
        const rows = await sql`
            SELECT t.id, t.name, t.contact_email, t.mp_preference_id,
                   c.inscription_fee_cents
            FROM teams t
            JOIN championships c ON c.id = t.championship_id
            WHERE t.id = ${teamId}
        `;
        const team = rows[0];

        if (!team) {
            console.error(`[championship] Team ${teamId} not found for MP payment ${paymentId}`);
            return NextResponse.json({ received: true });
        }

        // Ensure the payment id is defined before persisting it.
        if (typeof payment.id !== 'number') {
            console.error(`[championship] Missing payment ID in MP payment response for ${paymentId}`);
            return NextResponse.json({ received: true });
        }

        // A preference id must have been persisted before payment confirmation.
        // Otherwise a successful payment cannot be tied safely to this team.
        if (!team.mp_preference_id) {
            console.error(`[championship] Missing MP preference for team ${team.id}; refusing payment ${paymentId}`);
            return NextResponse.json({ received: true });
        }

        // The payment must belong to the team's own preference when the payment
        // response exposes a preference id.
        const paymentPreferenceId = getPreferenceId(payment);
        if (paymentPreferenceId && paymentPreferenceId !== team.mp_preference_id) {
            console.error(
                `[championship] MP preference mismatch for payment ${paymentId}: payment=${paymentPreferenceId}, team=${team.mp_preference_id}`
            );
            return NextResponse.json({ received: true });
        }

        // Validate currency (championship flow is BRL-only) and that the exact
        // amount in cents matches championship.inscription_fee_cents.
        const currency = (payment.currency_id || '').toUpperCase();
        if (currency !== 'BRL') {
            console.error(`[championship] MP payment ${paymentId} currency mismatch: ${currency || 'unknown'}`);
            return NextResponse.json({ received: true });
        }

        const amountPaidCents = Math.round((payment.transaction_amount || 0) * 100);
        const expectedFeeCents = Number(team.inscription_fee_cents) > 0
            ? Number(team.inscription_fee_cents)
            : 5000;

        if (amountPaidCents !== expectedFeeCents) {
            console.error(
                `[championship] MP payment ${paymentId} amount mismatch: ${amountPaidCents} != ${expectedFeeCents}`
            );
            return NextResponse.json({ received: true });
        }

        // Guarded UPDATE: only flips when the team is still pending; RETURNING
        // tells us whether this delivery actually changed the row, so retries
        // never send a duplicate confirmation email.
        const updated = await sql`
            UPDATE teams
            SET payment_status = 'paid',
                paid_at = NOW(),
                mp_payment_id = ${payment.id.toString()},
                amount_paid_cents = ${amountPaidCents},
                amount_paid_currency = 'brl',
                status = 'pending_approval',
                updated_at = NOW()
            WHERE id = ${team.id}
              AND payment_status = 'pending'
            RETURNING id, name, contact_email
        `;

        if (updated.length > 0) {
            console.log(`[championship] MP payment confirmed for team ${team.id}`);

            // Send confirmation email to the captain only on a real transition.
            try {
                await sendTeamPaymentReceivedEmail(updated[0].contact_email, updated[0].name);
                console.log(`[championship] Payment confirmation email sent to ${updated[0].contact_email}`);
            } catch (emailError) {
                console.error(`[championship] Failed to send MP payment confirmation email for team ${team.id}:`, emailError);
            }
        } else {
            console.log(`[championship] MP payment ${paymentId} already processed for team ${team.id}; no email sent.`);
        }

        return NextResponse.json({ received: true });
    } catch (error) {
        console.error('MP Webhook error:', error);
        return NextResponse.json(
            { error: 'Webhook handler failed' },
            { status: 500 }
        );
    }
}
