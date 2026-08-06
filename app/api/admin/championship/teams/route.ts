import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { computeRegistrationStats, type RegistrationStats } from '@/lib/registration';

// Whitelisted filter values. Anything outside these sets is rejected with a 400
// (never interpolated into SQL — all filtering below happens in JS on top of
// fully parameterized queries).
const VALID_STATUS = new Set(['all', 'pending_payment', 'pending_approval', 'approved', 'rejected', 'disqualified']);
const VALID_PAYMENT_STATUS = new Set(['all', 'pending', 'paid']);
const VALID_REGISTRATION = new Set(['all', 'complete', 'incomplete']);

function buildEmptySummary() {
    return {
        total: 0,
        status: {
            pending_payment: 0,
            pending_approval: 0,
            approved: 0,
            rejected: 0,
            disqualified: 0,
        },
        payment_status: { pending: 0, paid: 0 },
        registration: { complete: 0, incomplete: 0 },
    };
}

// GET /api/admin/championship/teams — List all teams (any status) with their players.
// Admin-only. Supports safe, validated query filters:
//   ?status=all|pending_payment|pending_approval|approved|rejected|disqualified
//   ?payment_status=all|pending|paid
//   ?registration=all|complete|incomplete
//   ?q=<name|tag|contact_email substring>
// Invalid filter values are rejected with 400; no value is ever interpolated into SQL.
export async function GET(request: NextRequest) {
    try {
        const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;

        if (!token || !verifyAdminToken(token)) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const sp = request.nextUrl.searchParams;
        const statusParam = sp.get('status') || 'all';
        const paymentStatusParam = sp.get('payment_status') || 'all';
        const registrationParam = sp.get('registration') || 'all';
        const qParam = (sp.get('q') || '').trim();

        if (!VALID_STATUS.has(statusParam)) {
            return NextResponse.json(
                { status: 'error', message: 'Status inválido' },
                { status: 400 }
            );
        }
        if (!VALID_PAYMENT_STATUS.has(paymentStatusParam)) {
            return NextResponse.json(
                { status: 'error', message: 'Payment status inválido' },
                { status: 400 }
            );
        }
        if (!VALID_REGISTRATION.has(registrationParam)) {
            return NextResponse.json(
                { status: 'error', message: 'Registration inválido' },
                { status: 400 }
            );
        }

        const teams = await sql`
            SELECT t.*, c.name AS championship_name
            FROM teams t
            JOIN championships c ON c.id = t.championship_id
            ORDER BY t.created_at DESC
        `;

        if (teams.length === 0) {
            return NextResponse.json({
                status: 'success',
                teams: [],
                summary: buildEmptySummary(),
            });
        }

        // All lookups stay parameterized; filtering happens below in JS.
        const [players, videoRows] = await Promise.all([
            sql`SELECT * FROM team_players ORDER BY team_id, id`,
            sql`SELECT team_id, status FROM team_videos WHERE status != 'deleted'`,
        ]);

        const playersByTeam = new Map<number, Array<Record<string, unknown>>>();
        for (const p of players as Array<Record<string, unknown>>) {
            const teamId = Number(p.team_id);
            if (!playersByTeam.has(teamId)) playersByTeam.set(teamId, []);
            playersByTeam.get(teamId)!.push(p);
        }

        const videoCounts = new Map<number, { total: number; approved: number }>();
        for (const v of videoRows as Array<Record<string, unknown>>) {
            const teamId = Number(v.team_id);
            const entry = videoCounts.get(teamId) || { total: 0, approved: 0 };
            entry.total += 1;
            if (v.status === 'approved') entry.approved += 1;
            videoCounts.set(teamId, entry);
        }

        // Summary counters over the whole dataset (stable tab badges for the admin).
        const summary = buildEmptySummary();
        summary.total = teams.length;
        const statusCounts = summary.status as Record<string, number>;
        const paymentCounts = summary.payment_status as Record<string, number>;

        const result: Array<Record<string, unknown>> = [];

        for (const t of teams as Array<Record<string, unknown>>) {
            const teamPlayers = playersByTeam.get(Number(t.id)) || [];
            const stats: RegistrationStats = computeRegistrationStats(teamPlayers);

            const teamStatus = String(t.status);
            const paymentStatus = String(t.payment_status);

            // Case-insensitive substring match on name / tag / contact_email.
            const qHaystack = [String(t.name || ''), String(t.tag || ''), String(t.contact_email || '')]
                .join(' ')
                .toLowerCase();
            const matchesQ = qParam === '' || qHaystack.includes(qParam.toLowerCase());
            const matchesStatus = statusParam === 'all' || teamStatus === statusParam;
            const matchesPayment = paymentStatusParam === 'all' || paymentStatus === paymentStatusParam;
            const matchesRegistration =
                registrationParam === 'all' ||
                (registrationParam === 'complete' && stats.registration_complete) ||
                (registrationParam === 'incomplete' && !stats.registration_complete);

            // Summary counts (unfiltered).
            if (teamStatus in statusCounts) statusCounts[teamStatus] += 1;
            if (paymentStatus in paymentCounts) paymentCounts[paymentStatus] += 1;
            if (stats.registration_complete) summary.registration.complete += 1;
            else summary.registration.incomplete += 1;

            if (!matchesStatus || !matchesPayment || !matchesRegistration || !matchesQ) continue;

            const captain = teamPlayers.find((p) => p.role === 'captain') || null;
            const counts = videoCounts.get(Number(t.id)) || { total: 0, approved: 0 };

            result.push({
                id: t.id,
                name: t.name,
                tag: t.tag,
                logo_url: t.logo_url,
                contact_email: t.contact_email,
                contact_discord: t.contact_discord,
                status: teamStatus,
                payment_status: paymentStatus,
                stripe_session_id: t.stripe_session_id,
                stripe_payment_intent_id: t.stripe_payment_intent_id,
                mp_preference_id: t.mp_preference_id,
                mp_payment_id: t.mp_payment_id,
                amount_paid_cents: t.amount_paid_cents,
                amount_paid_currency: t.amount_paid_currency,
                paid_at: t.paid_at,
                approved_at: t.approved_at,
                rejected_reason: t.rejected_reason,
                created_at: t.created_at,
                updated_at: t.updated_at,
                championship_id: t.championship_id,
                championship_name: t.championship_name,
                registration_complete: stats.registration_complete,
                player_count: stats.player_count,
                missing_email_count: stats.missing_email_count,
                captain_count: stats.captain_count,
                starter_count: stats.starter_count,
                approved_video_count: counts.approved,
                total_video_count: counts.total,
                captain: captain
                    ? {
                          name: captain.full_name,
                          valorant_nick: captain.valorant_nick,
                          riot_id: captain.riot_id,
                          rank: captain.rank,
                          email: captain.email,
                      }
                    : null,
                players: teamPlayers.map((p) => ({
                    id: p.id,
                    role: p.role,
                    full_name: p.full_name,
                    valorant_nick: p.valorant_nick,
                    riot_id: p.riot_id,
                    rank: p.rank,
                    email: p.email,
                })),
            });
        }

        return NextResponse.json({ status: 'success', teams: result, summary });
    } catch (error) {
        console.error('[championship] Admin teams error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
