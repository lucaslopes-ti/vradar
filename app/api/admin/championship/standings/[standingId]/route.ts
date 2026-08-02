import { NextRequest, NextResponse } from 'next/server';
import { getSql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { log } from '@/lib/logger';

interface RouteContext {
    params: Promise<{ standingId: string }>;
}

// PATCH /api/admin/championship/standings/[standingId] — manual position override
export async function PATCH(request: NextRequest, { params }: RouteContext) {
    try {
        const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
        if (!token || !verifyAdminToken(token)) {
            return NextResponse.json(
                { status: 'error', message: 'Não autenticado' },
                { status: 401 }
            );
        }

        const { standingId: standingIdParam } = await params;
        const standingId = parseInt(standingIdParam, 10);
        if (!Number.isInteger(standingId) || standingId <= 0) {
            return NextResponse.json(
                { status: 'error', message: 'Classificação inválida' },
                { status: 400 }
            );
        }

        const body = await request.json().catch(() => null);
        if (!body || typeof body !== 'object') {
            return NextResponse.json(
                { status: 'error', message: 'Corpo da requisição inválido' },
                { status: 400 }
            );
        }

        const { position_override, tiebreaker_note } = body;
        if (!Number.isInteger(position_override) || position_override <= 0) {
            return NextResponse.json(
                { status: 'error', message: 'Posição de override inválida' },
                { status: 400 }
            );
        }
        if (typeof tiebreaker_note !== 'string' || tiebreaker_note.trim().length < 5) {
            return NextResponse.json(
                { status: 'error', message: 'tiebreaker_note é obrigatório (mínimo 5 caracteres)' },
                { status: 400 }
            );
        }

        const db = getSql();
        const rows = await db`SELECT * FROM championship_standings WHERE id = ${standingId}`;
        const standing = rows[0];
        if (!standing) {
            return NextResponse.json(
                { status: 'error', message: 'Classificação não encontrada' },
                { status: 404 }
            );
        }

        // An override equal to the calculated position is meaningless — reject it.
        if (standing.position !== null && standing.position === position_override) {
            return NextResponse.json(
                { status: 'error', message: 'Override igual à posição calculada não faz sentido' },
                { status: 400 }
            );
        }

        const updatedRows = await db`
            UPDATE championship_standings
            SET position_override = ${position_override},
                tiebreaker_note = ${tiebreaker_note.trim()},
                updated_at = NOW()
            WHERE id = ${standingId}
            RETURNING *
        `;

        await audit({
            action: 'standings.override',
            targetType: 'standing',
            targetId: standingId,
            actorType: 'admin',
            actorLabel: 'admin',
            payload: {
                team_id: standing.team_id,
                position_override,
                previous_position: standing.position,
            },
        });

        return NextResponse.json({ status: 'success', data: updatedRows[0] ?? null });
    } catch (error) {
        log.error('[championship] standings override error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
