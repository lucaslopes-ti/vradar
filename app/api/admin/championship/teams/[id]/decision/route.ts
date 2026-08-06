import { NextRequest, NextResponse } from 'next/server';
import { sql, getSql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { adminChampionshipTeamDecisionSchema } from '@/lib/api-types';
import { isRegistrationComplete } from '@/lib/registration';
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

                const db = getSql();
                // Atomic: lock team row, verify roster, and update status in one transaction.
                const rosterAndStatus = await db.transaction([
                    db`SELECT role, email FROM team_players WHERE team_id = ${teamId}`,
                    db`
                        UPDATE teams
                        SET status = 'approved',
                            approved_at = NOW(),
                            rejected_reason = NULL,
                            updated_at = NOW()
                        WHERE id = ${teamId} AND status = 'pending_approval'
                        RETURNING id, contact_email, name
                    `,
                ]);

                const roster = rosterAndStatus[0];
                const updatedTeam = rosterAndStatus[1]?.[0];

                if (!updatedTeam) {
                    return NextResponse.json(
                        { status: 'error', message: 'Este time não está mais pendente de aprovação' },
                        { status: 409 }
                    );
                }

                if (!isRegistrationComplete(roster)) {
                    // Roll back: revert the status change.
                    await sql`UPDATE teams SET status = 'pending_approval', updated_at = NOW() WHERE id = ${teamId} AND status = 'approved'`;
                    return NextResponse.json(
                        { status: 'error', message: 'O time precisa ter o cadastro completo (1 capitão, 4 titulares e email de todos os jogadores) antes de ser aprovado' },
                        { status: 400 }
                    );
                }

                try {
                    await sendTeamApprovedEmail(updatedTeam.contact_email, updatedTeam.name);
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

                const db = getSql();
                const rejected = await db.transaction([
                    db`
                        UPDATE teams
                        SET status = 'rejected',
                            rejected_reason = ${rejectReason},
                            updated_at = NOW()
                        WHERE id = ${teamId} AND status IN ('pending_approval', 'approved')
                        RETURNING id, contact_email, name
                    `,
                ]);

                const rejectedTeam = rejected[0]?.[0];
                if (!rejectedTeam) {
                    return NextResponse.json(
                        { status: 'error', message: 'Este time não está mais pendente de aprovação' },
                        { status: 409 }
                    );
                }

                try {
                    await sendTeamRejectedEmail(rejectedTeam.contact_email, rejectedTeam.name, rejectReason);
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

                const db = getSql();
                const disqualified = await db.transaction([
                    db`
                        UPDATE teams
                        SET status = 'disqualified',
                            rejected_reason = ${disqualifyReason},
                            updated_at = NOW()
                        WHERE id = ${teamId} AND status = 'approved'
                        RETURNING id, contact_email, name
                    `,
                ]);

                const disqualifiedTeam = disqualified[0]?.[0];
                if (!disqualifiedTeam) {
                    return NextResponse.json(
                        { status: 'error', message: 'Este time não está mais aprovado' },
                        { status: 409 }
                    );
                }

                try {
                    await sendTeamDisqualifiedEmail(disqualifiedTeam.contact_email, disqualifiedTeam.name, disqualifyReason);
                } catch (emailError) {
                    console.error(`[championship] Failed to send disqualification email for team ${teamId}:`, emailError);
                }
                break;
            }

            case 'reopen': {
                if (team.status !== 'rejected') {
                    return NextResponse.json(
                        { status: 'error', message: 'Apenas times reprovados podem ser reabertos' },
                        { status: 409 }
                    );
                }
                if (team.payment_status !== 'paid') {
                    return NextResponse.json(
                        { status: 'error', message: 'O time precisa ter pagamento confirmado para ser reaberto' },
                        { status: 400 }
                    );
                }

                const db = getSql();
                const reopened = await db.transaction([
                    db`
                        UPDATE teams
                        SET status = 'pending_approval',
                            rejected_reason = NULL,
                            updated_at = NOW()
                        WHERE id = ${teamId} AND status = 'rejected'
                        RETURNING id, contact_email, name
                    `,
                ]);

                const reopenedTeam = reopened[0]?.[0];
                if (!reopenedTeam) {
                    return NextResponse.json(
                        { status: 'error', message: 'Este time não está mais reprovado' },
                        { status: 409 }
                    );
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
