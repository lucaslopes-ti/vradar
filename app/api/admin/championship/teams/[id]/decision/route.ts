import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { adminChampionshipTeamDecisionSchema } from '@/lib/api-types';
import {
    sendTeamApprovedEmail,
    sendTeamRejectedEmail,
    sendTeamDisqualifiedEmail,
} from '@/app/api/championship/team-emails';

interface RouteContext {
    params: Promise<{ id: string }>;
}

// POST /api/admin/championship/teams/[id]/decision — Approve, reject or disqualify a team
export async function POST(request: NextRequest, { params }: RouteContext) {
    try {
        const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;

        if (!token || !verifyAdminToken(token)) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const { id } = await params;
        const teamId = parseInt(id, 10);

        if (Number.isNaN(teamId)) {
            return NextResponse.json(
                { status: 'error', message: 'Time não encontrado' },
                { status: 404 }
            );
        }

        const body = await request.json();
        const result = adminChampionshipTeamDecisionSchema.safeParse(body);

        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { action, reason } = result.data;

        const teams = await sql`SELECT * FROM teams WHERE id = ${teamId}`;
        const team = teams[0];

        if (!team) {
            return NextResponse.json(
                { status: 'error', message: 'Time não encontrado' },
                { status: 404 }
            );
        }

        const fallbackReason = 'Não informado pela organização';

        switch (action) {
            case 'approve': {
                if (team.payment_status !== 'paid') {
                    return NextResponse.json(
                        { status: 'error', message: 'O time precisa ter o pagamento confirmado antes de ser aprovado' },
                        { status: 400 }
                    );
                }
                if (team.status !== 'pending_approval') {
                    return NextResponse.json(
                        { status: 'error', message: 'Apenas times com status "pending_approval" podem ser aprovados' },
                        { status: 409 }
                    );
                }

                await sql`
                    UPDATE teams
                    SET status = 'approved',
                        approved_at = NOW(),
                        rejected_reason = NULL,
                        updated_at = NOW()
                    WHERE id = ${teamId}
                `;

                try {
                    await sendTeamApprovedEmail(team.contact_email, team.name);
                } catch (emailError) {
                    console.error(`[championship] Failed to send approval email for team ${teamId}:`, emailError);
                }
                break;
            }

            case 'reject': {
                if (team.status === 'rejected' || team.status === 'disqualified' || team.status === 'pending_payment') {
                    return NextResponse.json(
                        { status: 'error', message: 'Este time não pode ser reprovado no estado atual' },
                        { status: 409 }
                    );
                }
                const rejectReason = (reason || '').trim() || fallbackReason;

                await sql`
                    UPDATE teams
                    SET status = 'rejected',
                        rejected_reason = ${rejectReason},
                        updated_at = NOW()
                    WHERE id = ${teamId}
                `;

                try {
                    await sendTeamRejectedEmail(team.contact_email, team.name, rejectReason);
                } catch (emailError) {
                    console.error(`[championship] Failed to send rejection email for team ${teamId}:`, emailError);
                }
                break;
            }

            case 'disqualify': {
                if (team.status !== 'approved') {
                    return NextResponse.json(
                        { status: 'error', message: 'Apenas times aprovados podem ser desclassificados' },
                        { status: 409 }
                    );
                }
                const disqualifyReason = (reason || '').trim() || fallbackReason;

                await sql`
                    UPDATE teams
                    SET status = 'disqualified',
                        rejected_reason = ${disqualifyReason},
                        updated_at = NOW()
                    WHERE id = ${teamId}
                `;

                try {
                    await sendTeamDisqualifiedEmail(team.contact_email, team.name, disqualifyReason);
                } catch (emailError) {
                    console.error(`[championship] Failed to send disqualification email for team ${teamId}:`, emailError);
                }
                break;
            }
        }

        return NextResponse.json({ status: 'success' });
    } catch (error) {
        console.error('[championship] Admin team decision error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
