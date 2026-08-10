import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { getMercadoPago, getPaymentPaidAmountCents, getPaymentTransactionAmountCents } from '@/lib/mercadopago';
import { sendTeamPaymentReceivedEmail, sendTeamRejectedEmail } from '@/app/api/championship/team-emails';
import { sendTeamPaidNotificationEmail } from '@/lib/admin-emails';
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
    // Hoisted so the outer catch can include it in error logs for correlation.
    let webhookDataId: string | null = null;
    try {
        const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
        if (!secret) {
            console.error('[championship] MERCADOPAGO_WEBHOOK_SECRET is not configured; webhook is disabled');
            return NextResponse.json({ received: true });
        }

        const url = new URL(request.url);
        const dataId = url.searchParams.get('data.id');
        webhookDataId = dataId;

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

        // Confirm the Payment via the Mercado Pago API. A failed lookup (payment
        // not found, API error) is acknowledged so Mercado Pago stops retrying;
        // the detail is logged server-side for diagnostics.
        const { config } = getMercadoPago();
        const paymentClient = new Payment(config);
        let payment;
        try {
            payment = await paymentClient.get({ id: paymentId });
        } catch (paymentError) {
            console.error(`[championship] Failed to fetch MP payment ${paymentId} from API:`, paymentError);
            return NextResponse.json({ received: true });
        }

        // Handle revocable payment statuses (refund, chargeback, cancellation).
        const REVOKABLE_STATUSES = new Set(['refunded', 'charged_back', 'cancelled']);
        if (REVOKABLE_STATUSES.has(payment.status || '')) {
            console.log(`[championship] MP payment ${paymentId} has revocable status: ${payment.status}; processing reversal.`);

            // Ensure the payment id is defined before looking up the team.
            if (typeof payment.id !== 'number') {
                console.error(`[championship] Missing payment ID in MP payment response for ${paymentId}; cannot process reversal.`);
                return NextResponse.json({ received: true });
            }

            // Find the team by mp_payment_id (the payment was previously confirmed).
            const paymentTeamRows = await sql`
                SELECT id, name, contact_email, status, payment_status
                FROM teams
                WHERE mp_payment_id = ${payment.id.toString()}
            `;
            const paymentTeam = paymentTeamRows[0];

            if (paymentTeam && paymentTeam.payment_status === 'paid') {
                await sql`
                    UPDATE teams
                    SET payment_status = 'refunded',
                        status = 'rejected',
                        updated_at = NOW()
                    WHERE id = ${paymentTeam.id}
                      AND payment_status = 'paid'
                `;
                console.log(`[championship] Team ${paymentTeam.id} payment reversed (${payment.status})`);

                // Notify the captain.
                try {
                    await sendTeamRejectedEmail(paymentTeam.contact_email, paymentTeam.name, `Pagamento ${payment.status || 'estornado'} pelo Mercado Pago`);
                } catch (emailError) {
                    console.error(`[championship] Failed to send refund notification email for team ${paymentTeam.id}:`, emailError);
                }
            } else if (paymentTeam) {
                console.log(`[championship] Team ${paymentTeam.id} already in payment_status=${paymentTeam.payment_status}; ignoring ${payment.status} notification.`);
            } else {
                console.log(`[championship] No team found with mp_payment_id=${payment.id} for revocable payment; ignoring.`);
            }

            return NextResponse.json({ received: true });
        }

        // Only approved payments mark a team as paid from here on.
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
            // Fallback: backfill mp_preference_id from payment metadata if possible.
            const metaPrefId = getPreferenceId(payment);
            if (metaPrefId) {
                console.log(`[championship] Backfilling mp_preference_id for team ${team.id} from payment metadata: ${metaPrefId}`);
                await sql`UPDATE teams SET mp_preference_id = ${metaPrefId}, updated_at = NOW() WHERE id = ${team.id} AND mp_preference_id IS NULL`;
                team.mp_preference_id = metaPrefId;
            } else {
                console.error(`[championship] Missing MP preference for team ${team.id} and no preference_id in payment metadata; refusing payment ${paymentId}`);
                return NextResponse.json({ received: true });
            }
        }

        // The payment must belong to the team's own preference when the payment
        // response exposes a preference id.
        const paymentPreferenceId = getPreferenceId(payment);
        if (paymentPreferenceId) {
            if (paymentPreferenceId !== team.mp_preference_id) {
                console.error(
                    `[championship] MP preference mismatch for payment ${paymentId}: payment=${paymentPreferenceId}, team=${team.mp_preference_id}`
                );
                return NextResponse.json({ received: true });
            }
        } else {
            // If the team has a stored preference but the payment doesn't carry one,
            // we cannot verify the payment belongs to this team. Reject it to prevent
            // cross-team payment association.
            console.error(
                `[championship] MP payment ${paymentId} has no preference_id; cannot verify against team ${team.id} preference ${team.mp_preference_id}`
            );
            return NextResponse.json({ received: true });
        }

        // Validate currency (championship flow is BRL-only) and that the
        // requested amount (transaction_amount — the unit_price the preference
        // charged) matches championship.inscription_fee_cents. total_paid_amount
        // may exceed transaction_amount when the buyer pays with installment
        // interest, so it is used only for the persisted record, never for the
        // fee check; a missing/zero requested amount is rejected instead of
        // being accepted as valid.
        const currency = (payment.currency_id || '').toUpperCase();
        if (currency !== 'BRL') {
            console.error(`[championship] MP payment ${paymentId} currency mismatch: ${currency || 'unknown'}`);
            return NextResponse.json({ received: true });
        }

        const requestedAmountCents = getPaymentTransactionAmountCents(payment);
        const amountPaidCents = getPaymentPaidAmountCents(payment);
        const feeRaw = team.inscription_fee_cents;
        const expectedFeeCents = typeof feeRaw === 'number' && Number.isFinite(feeRaw) && feeRaw >= 0
            ? feeRaw
            : null;

        if (expectedFeeCents === null) {
            console.error(`[championship] Invalid or missing inscription_fee_cents for team ${team.id} championship; refusing payment ${paymentId}`);
            return NextResponse.json({ received: true });
        }

        if (requestedAmountCents === null) {
            console.error(`[championship] MP payment ${paymentId} has no valid requested amount; refusing to mark team ${team.id} as paid`);
            return NextResponse.json({ received: true });
        }

        if (requestedAmountCents !== expectedFeeCents) {
            console.error(
                `[championship] MP payment ${paymentId} amount mismatch: requested ${requestedAmountCents} != expected ${expectedFeeCents}`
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
                status = 'approved',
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

            // Notify admin(s) that a new team paid and was automatically confirmed.
            try {
                await sendTeamPaidNotificationEmail(
                    updated[0].name,
                    team.id,
                    updated[0].contact_email
                );
            } catch (adminEmailError) {
                console.error(`[championship] Failed to send admin paid-team notification for team ${team.id}:`, adminEmailError);
            }
        } else {
            console.log(`[championship] MP payment ${paymentId} already processed for team ${team.id}; no email sent.`);
        }

        return NextResponse.json({ received: true });
    } catch (error) {
        console.error(`MP Webhook error (data.id=${webhookDataId ?? 'unknown'}):`, error);
        const isConfigError =
            error instanceof Error &&
            (error.message.includes('not configured') || error.message.includes('is not configured'));
        return NextResponse.json(
            { error: isConfigError ? 'Webhook not configured' : 'Webhook handler failed' },
            { status: isConfigError ? 200 : 500 }
        );
    }
}
