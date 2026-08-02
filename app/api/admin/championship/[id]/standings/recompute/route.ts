import { NextRequest, NextResponse } from 'next/server';
import { getSql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { recomputeStandingsForChampionship } from '@/lib/championship-standings';
import { log } from '@/lib/logger';

interface RouteContext {
    params: Promise<{ id: string }>;
}

// POST /api/admin/championship/[id]/standings/recompute — recompute standings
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
        const championshipId = parseInt(id, 10);
        if (!Number.isInteger(championshipId) || championshipId <= 0) {
            return NextResponse.json(
                { status: 'error', message: 'Campeonato inválido' },
                { status: 400 }
            );
        }

        const db = getSql();
        const championships = await db`SELECT id, name FROM championships WHERE id = ${championshipId}`;
        if (!championships[0]) {
            return NextResponse.json(
                { status: 'error', message: 'Campeonato não encontrado' },
                { status: 404 }
            );
        }

        const teams = await recomputeStandingsForChampionship(championshipId);

        return NextResponse.json({ status: 'success', data: { teams } });
    } catch (error) {
        log.error('[championship] recompute standings error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
