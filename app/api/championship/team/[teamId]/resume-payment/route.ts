import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { getMercadoPago, getCheckoutUrl } from '@/lib/mercadopago';
import { getChampionshipRegisterUrl, getChampionshipSuccessUrl } from '@/lib/championship-urls';

interface RouteContext {
    params: Promise<{ teamId: string }>;
}

// Trusted, configured origin used for redirect/notification URLs. The
// client-controlled Origin header must never be used for building these URLs.
function getAppOrigin(): string {
    return (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://vradar.com.br').replace(/\/+$/, '');
}

// GET /api/championship/team/[teamId]/resume-payment
// Lets the team captain generate a fresh Mercado Pago checkout URL when their
// team is stuck in `pending_payment` (e.g. the redirect failed or the payment
// was abandoned). A brand new preference is always created so the checkout
// link is valid; the old preference is never reused.
export async function GET(request: NextRequest, { params }: RouteContext) {
    try {
        // Auth check
        const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
        const payload = token ? verifyToken(token) : null;
        if (!payload) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const { teamId: id } = await params;
        const teamId = parseInt(id, 10);
        if (Number.isNaN(teamId)) {
            return NextResponse.json(
                { status: 'error', message: 'Time não encontrado' },
                { status: 404 }
            );
        }

        // Find the team and its championship (single source of truth for the fee).
        const rows = await sql`
            SELECT t.id, t.name, t.championship_id, t.captain_user_id, t.contact_email,
                   t.status, t.mp_payment_id,
                   c.name AS championship_name, c.inscription_fee_cents
            FROM teams t
            JOIN championships c ON c.id = t.championship_id
            WHERE t.id = ${teamId}
        `;
        const team = rows[0];

        if (!team) {
            return NextResponse.json(
                { status: 'error', message: 'Time não encontrado' },
                { status: 404 }
            );
        }

        // Ownership: only the captain can resume their own team's payment.
        if (team.captain_user_id !== payload.userId) {
            return NextResponse.json(
                { status: 'error', message: 'Acesso negado' },
                { status: 403 }
            );
        }

        // Only a team still waiting for payment can be resumed. A team that
        // already paid (or already progressed) must not get a new checkout URL.
        if (team.status !== 'pending_payment' || team.mp_payment_id !== null) {
            return NextResponse.json(
                { status: 'error', message: 'Este time não está aguardando pagamento' },
                { status: 409 }
            );
        }

        // Create a fresh Mercado Pago preference. Single source of truth for
        // the fee: championship.inscription_fee_cents (default R$ 50 = 5000
        // cents). The old preference is intentionally not reused — a checkout
        // link only stays valid for the preference it was generated from.
        const origin = getAppOrigin();
        const feeCents = Number(team.inscription_fee_cents);

        let preferenceRes;
        try {
            const { preference } = getMercadoPago();
            preferenceRes = await preference.create({
                body: {
                    items: [
                        {
                            id: team.championship_id.toString(),
                            title: `${team.championship_name} - Inscrição do time ${team.name ?? ''}`.trim(),
                            description: 'Taxa de inscrição por time',
                            quantity: 1,
                            unit_price: feeCents / 100,
                            currency_id: 'BRL',
                        }
                    ],
                    payer: {
                        email: team.contact_email,
                    },
                    back_urls: {
                        success: `${origin}${getChampionshipSuccessUrl('pt')}?team_id=${teamId}`,
                        failure: `${origin}${getChampionshipRegisterUrl('pt')}`,
                        pending: `${origin}${getChampionshipRegisterUrl('pt')}`,
                    },
                    auto_return: 'approved',
                    external_reference: teamId.toString(),
                    metadata: {
                        type: 'championship_team',
                        teamId: teamId.toString(),
                        championshipId: team.championship_id.toString(),
                        userId: payload.userId.toString(),
                    },
                    notification_url: `${origin}/api/webhook/mercadopago`,
                }
            });
        } catch (mpError) {
            // Never leak internal Mercado Pago details (API error bodies, HTTP
            // statuses, response payloads) to the client — log them server-side
            // and return a generic message.
            console.error(`[championship] Resume payment: MP preference creation failed for team ${teamId}:`, mpError);
            return NextResponse.json(
                { status: 'error', message: 'Não foi possível gerar o link de pagamento. Tente novamente.' },
                { status: 502 }
            );
        }

        // Persist the new preference id on the team so the webhook can later
        // verify the payment belongs to this preference.
        await sql`UPDATE teams SET mp_preference_id = ${preferenceRes.id}, updated_at = NOW() WHERE id = ${teamId}`;

        // The checkout URL is resolved by the configured mode (sandbox by
        // default). It never falls back to the other environment's URL, and a
        // missing expected URL fails loudly server-side while the client only
        // sees a generic message.
        let checkoutUrl: string;
        try {
            checkoutUrl = getCheckoutUrl(preferenceRes);
        } catch (urlError) {
            console.error(`[championship] Resume payment: team ${teamId} MP preference missing expected checkout URL:`, urlError);
            return NextResponse.json(
                { status: 'error', message: 'Não foi possível gerar o link de pagamento. Tente novamente.' },
                { status: 502 }
            );
        }

        return NextResponse.json({
            status: 'success',
            checkoutUrl,
            teamId,
        });
    } catch (error) {
        console.error('[championship] Resume payment error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
