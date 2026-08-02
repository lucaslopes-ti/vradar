import { NextRequest, NextResponse } from 'next/server';
import { getSql } from '@/lib/db';
import { verifyAdminToken, ADMIN_COOKIE_NAME } from '@/lib/auth';
import { generateRoundRobin } from '@/lib/round-robin';
import { audit } from '@/lib/audit';
import { log } from '@/lib/logger';

interface RouteContext {
    params: Promise<{ id: string }>;
}

type ExclusionReason = 'missing_video' | 'pending_approval' | 'not_paid';

interface ExcludedTeam {
    id: number;
    name: string;
    reason: ExclusionReason;
}

/**
 * Build a single multi-row INSERT from a list of rows.
 * Uses `$1, $2, ...` placeholders so every value is parameterized.
 */
function buildMultiInsert(
    table: string,
    columns: string[],
    rows: unknown[][],
): { text: string; params: unknown[] } {
    if (rows.length === 0) return { text: '', params: [] };
    const placeholders = rows
        .map((row, r) => `(${row.map((_, c) => `$${r * columns.length + c + 1}`).join(', ')})`)
        .join(', ');
    return {
        text: `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${placeholders}`,
        params: rows.flat(),
    };
}

// POST /api/admin/championship/[id]/generate-matches — generate round-robin schedule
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

        const searchParams = request.nextUrl.searchParams;
        const force = searchParams.get('force') === 'true';
        let seed: number | undefined;
        const seedParam = searchParams.get('seed');
        if (seedParam !== null) {
            const parsedSeed = parseInt(seedParam, 10);
            if (!Number.isInteger(parsedSeed)) {
                return NextResponse.json(
                    { status: 'error', message: 'Seed inválida' },
                    { status: 400 }
                );
            }
            seed = parsedSeed;
        }

        const db = getSql();

        const championships = await db`
            SELECT id, name, starts_at, ends_at
            FROM championships
            WHERE id = ${championshipId}
        `;
        const championship = championships[0];

        if (!championship) {
            return NextResponse.json(
                { status: 'error', message: 'Campeonato não encontrado' },
                { status: 404 }
            );
        }
        if (championship.ends_at == null) {
            return NextResponse.json(
                { status: 'error', message: 'campeonato sem data de término definida' },
                { status: 400 }
            );
        }
        if (championship.starts_at == null) {
            return NextResponse.json(
                { status: 'error', message: 'campeonato sem data de início definida' },
                { status: 400 }
            );
        }

        // If any non-scheduled match exists, the championship has already started.
        const existingMatches = await db`
            SELECT id, status
            FROM championship_matches
            WHERE championship_id = ${championshipId}
        `;
        const hasStarted = existingMatches.some((m) => m.status !== 'scheduled');
        if (hasStarted) {
            return NextResponse.json(
                { status: 'error', message: 'campeonato já iniciado' },
                { status: 409 }
            );
        }
        if (existingMatches.length > 0 && !force) {
            return NextResponse.json(
                { status: 'error', message: 'partidas já geradas para este campeonato' },
                { status: 409 }
            );
        }
        if (force && existingMatches.length > 0) {
            // Only scheduled matches exist and force is set → delete and recreate.
            await db`DELETE FROM championship_matches WHERE championship_id = ${championshipId}`;
            await db`DELETE FROM championship_standings WHERE championship_id = ${championshipId}`;
        }

        // Team validation: approved + paid + full roster with approved videos.
        const teams = await db`
            SELECT t.id, t.name, t.status, t.payment_status
            FROM teams t
            WHERE t.championship_id = ${championshipId}
            ORDER BY t.id
        `;
        const players = await db`
            SELECT tp.team_id, tp.video_status
            FROM team_players tp
            JOIN teams t ON t.id = tp.team_id
            WHERE t.championship_id = ${championshipId}
        `;

        const playersByTeam = new Map<number, Array<Record<string, unknown>>>();
        for (const p of players) {
            const list = playersByTeam.get(p.team_id) ?? [];
            list.push(p);
            playersByTeam.set(p.team_id, list);
        }

        const included: Array<{ id: number; name: string }> = [];
        const excluded: ExcludedTeam[] = [];

        for (const team of teams) {
            let reason: ExclusionReason | null = null;
            if (team.payment_status !== 'paid') {
                reason = 'not_paid';
            } else if (team.status !== 'approved') {
                reason = 'pending_approval';
            } else {
                const roster = playersByTeam.get(team.id) ?? [];
                const rosterComplete =
                    roster.length >= 5 && roster.every((p) => p.video_status === 'approved');
                if (!rosterComplete) reason = 'missing_video';
            }
            if (reason) {
                excluded.push({ id: team.id, name: team.name, reason });
            } else {
                included.push({ id: team.id, name: team.name });
            }
        }

        if (included.length < 2) {
            return NextResponse.json(
                { status: 'error', message: 'É necessário no mínimo 2 times validados para gerar as partidas' },
                { status: 400 }
            );
        }

        // Pure round-robin generation (respects seed for reproducibility).
        const generated = generateRoundRobin(included.map((t) => t.id), seed);

        // Distribute rounds uniformly between starts_at and ends_at.
        const startsMs = new Date(championship.starts_at).getTime();
        const endsMs = new Date(championship.ends_at).getTime();
        if (endsMs <= startsMs) {
            return NextResponse.json(
                { status: 'error', message: 'Datas do campeonato inválidas' },
                { status: 400 }
            );
        }
        const totalRounds = generated.length > 0
            ? Math.max(...generated.map((m) => m.round_number))
            : 0;
        const intervalMs = totalRounds > 1 ? (endsMs - startsMs) / (totalRounds - 1) : 0;
        const scheduledByRound = new Map<number, string>();
        for (let r = 1; r <= totalRounds; r++) {
            scheduledByRound.set(r, new Date(startsMs + (r - 1) * intervalMs).toISOString());
        }

        const matchRows = generated.map((m) => [
            championshipId,
            m.round_number,
            m.match_number,
            m.team_a_id,
            m.team_b_id,
            scheduledByRound.get(m.round_number),
            'scheduled',
        ]);
        const standingsRows = included.map((t) => [championshipId, t.id, 0, 0, 0, 0]);

        // Lock the championship and re-validate the team list inside the transaction.
        const results = await db.transaction([
            db`SELECT id, name FROM championships WHERE id = ${championshipId} FOR UPDATE`,
            db`
                SELECT t.id, t.name
                FROM teams t
                WHERE t.championship_id = ${championshipId}
                  AND t.status = 'approved'
                  AND t.payment_status = 'paid'
                  AND (SELECT COUNT(*) FROM team_players tp WHERE tp.team_id = t.id) >= 5
                  AND NOT EXISTS (
                      SELECT 1 FROM team_players tp
                      WHERE tp.team_id = t.id AND tp.video_status IS DISTINCT FROM 'approved'
                  )
                ORDER BY t.id
            `,
        ]);

        if (!results[0] || results[0].length === 0) {
            return NextResponse.json(
                { status: 'error', message: 'Campeonato não encontrado' },
                { status: 404 }
            );
        }

        const revalidatedIds = new Set<number>(results[1].map((t) => t.id));
        const includedIds = new Set<number>(included.map((t) => t.id));
        if (
            revalidatedIds.size !== includedIds.size ||
            [...revalidatedIds].some((tid) => !includedIds.has(tid))
        ) {
            return NextResponse.json(
                { status: 'error', message: 'Lista de times alterada durante a geração, tente novamente' },
                { status: 409 }
            );
        }

        // Persist matches + standings atomically.
        const matchInsert = buildMultiInsert(
            'championship_matches',
            ['championship_id', 'round_number', 'match_number', 'team_a_id', 'team_b_id', 'scheduled_at', 'status'],
            matchRows,
        );
        const standingsInsert = buildMultiInsert(
            'championship_standings',
            ['championship_id', 'team_id', 'wins', 'losses', 'map_diff', 'round_diff'],
            standingsRows,
        );
        await db.transaction([
            db.query(matchInsert.text, matchInsert.params),
            db.query(standingsInsert.text, standingsInsert.params),
        ]);

        await audit({
            action: 'matches.generated',
            targetType: 'championship',
            targetId: championshipId,
            actorType: 'admin',
            actorLabel: 'admin',
            payload: {
                teamCount: included.length,
                matchCount: generated.length,
                seed: seed ?? null,
                excluded: excluded.map((e) => ({ id: e.id, name: e.name, reason: e.reason })),
            },
        });

        return NextResponse.json({
            status: 'success',
            data: {
                rounds: totalRounds,
                matches_created: generated.length,
                teams_included: included.length,
                teams_excluded: excluded,
            },
        });
    } catch (error) {
        log.error('[championship] generate matches error:', error);
        return NextResponse.json(
            { status: 'error', message: 'Erro interno do servidor' },
            { status: 500 }
        );
    }
}
