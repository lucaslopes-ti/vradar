import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { sql } from '@/lib/db';
import { getChampionshipRegisterUrl } from '@/lib/championship-urls';
import styles from './times.module.css';
import { Metadata } from 'next';
import TeamRoster, { type PublicPlayer } from './TeamRoster';
import { SEO_ROUTES, buildPageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'championship' });
    return buildPageMetadata({
        locale,
        route: SEO_ROUTES.tournamentTeams,
        title: `${t('teams.title')} | VRadar`,
        description: t('teams.subtitle'),
    });
}

interface Captain {
    name: string;
    riot_id: string;
    rank: string;
}

interface Team {
    id: number;
    name: string;
    tag: string;
    logo_url: string | null;
    captain: Captain;
    created_at: string;
    player_count: number;
    players: PublicPlayer[];
}

interface ChampionshipInfo {
    max_teams: number;
    registered_count: number;
}

async function getApprovedTeams(): Promise<Team[]> {
    try {
        const result = await sql`
            SELECT t.id, t.name, t.tag, t.logo_url,
                   (SELECT COUNT(*) FROM team_players WHERE team_id = t.id) as player_count,
                   p.full_name as captain_name, p.riot_id as captain_riot_id, p.rank as captain_rank,
                   (SELECT COALESCE(json_agg(json_build_object(
                       'full_name', tp.full_name,
                       'valorant_nick', tp.valorant_nick,
                       'riot_id', tp.riot_id,
                       'rank', tp.rank,
                       'role', tp.role
                   ) ORDER BY CASE WHEN tp.role = 'captain' THEN 0 WHEN tp.role = 'starter' THEN 1 ELSE 2 END, tp.id), '[]'::json)
                    FROM team_players tp WHERE tp.team_id = t.id) as players
            FROM teams t
            LEFT JOIN team_players p ON p.team_id = t.id AND p.role = 'captain'
            WHERE t.status = 'approved' AND t.payment_status = 'paid'
            ORDER BY t.created_at ASC
        `;
        if (Array.isArray(result)) {
            return result.map((row: Record<string, unknown>) => ({
                id: row.id as number,
                name: row.name as string,
                tag: row.tag as string,
                logo_url: (row.logo_url as string | null) || null,
                created_at: (row.created_at as string) || '',
                player_count: Number(row.player_count || 0),
                players: Array.isArray(row.players)
                    ? row.players.map((player) => {
                        const publicPlayer = player as Record<string, unknown>;
                        return {
                            full_name: String(publicPlayer.full_name || ''),
                            valorant_nick: String(publicPlayer.valorant_nick || ''),
                            riot_id: String(publicPlayer.riot_id || ''),
                            rank: String(publicPlayer.rank || ''),
                            role: String(publicPlayer.role || ''),
                        };
                    })
                    : [],
                captain: {
                    name: (row.captain_name as string) || '—',
                    riot_id: (row.captain_riot_id as string) || '—',
                    rank: (row.captain_rank as string) || '—',
                },
            }));
        }
    } catch {
        // Fallback if tables don't exist yet
    }
    return [];
}

async function getChampionshipInfo(): Promise<ChampionshipInfo> {
    try {
        const result = await sql`
            SELECT max_teams,
                   (SELECT COUNT(*) FROM teams
                    WHERE championship_id = championships.id
                      AND status = 'approved'
                      AND payment_status = 'paid') as registered_count
            FROM championships
            WHERE is_active = true
            ORDER BY created_at DESC
            LIMIT 1
        `;
        if (Array.isArray(result) && result.length > 0) {
            const row = result[0] as Record<string, unknown>;
            return {
                max_teams: (row.max_teams as number) || 32,
                registered_count: Number(row.registered_count || 0),
            };
        }
    } catch {
        // Fallback
    }
    return { max_teams: 32, registered_count: 0 };
}

async function getValidatedVideoCounts(): Promise<Map<number, { approved: number; total: number }>> {
    const counts = new Map<number, { approved: number; total: number }>();
    try {
        const result = await sql`
            SELECT t.id AS team_id,
                   COUNT(tp.id) FILTER (WHERE tp.video_status = 'approved') AS approved_count,
                   COUNT(tp.id) AS total_players
            FROM teams t
            LEFT JOIN team_players tp ON tp.team_id = t.id
            WHERE t.status = 'approved' AND t.payment_status = 'paid'
            GROUP BY t.id
        `;
        if (Array.isArray(result)) {
            for (const row of result as Array<Record<string, unknown>>) {
                counts.set(Number(row.team_id), {
                    approved: Number(row.approved_count || 0),
                    total: Number(row.total_players || 0),
                });
            }
        }
    } catch {
        // Fallback if tables don't exist yet
    }
    return counts;
}

function rankClass(rank: string): string {
    const normalized = rank.toLowerCase();
    if (normalized.includes('iron')) return styles.rankIron;
    if (normalized.includes('bronze')) return styles.rankBronze;
    if (normalized.includes('silver')) return styles.rankSilver;
    if (normalized.includes('gold')) return styles.rankGold;
    if (normalized.includes('platinum')) return styles.rankPlatinum;
    if (normalized.includes('diamond')) return styles.rankDiamond;
    if (normalized.includes('ascendant')) return styles.rankAscendant;
    if (normalized.includes('immortal')) return styles.rankImmortal;
    if (normalized.includes('radiant')) return styles.rankRadiant;
    return styles.rankDefault;
}

export default async function TeamsPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'championship' });
    const teams = await getApprovedTeams();
    const info = await getChampionshipInfo();
    const videoCounts = await getValidatedVideoCounts();
    const slotsLeft = Math.max(0, info.max_teams - info.registered_count);

    return (
        <>
            <Header />
            <main id="main-content" className={styles.page}>
                <div className={styles.background} aria-hidden="true" />
                <div className={styles.grid} aria-hidden="true" />

                <section className={styles.hero}>
                    <div className={styles.heroInner}>
                        <span className={styles.badge}>VRadar Cup 2026</span>
                        <h1 className={styles.title}>{t('teams.title')}</h1>
                        <p className={styles.subtitle}>{t('teams.subtitle')}</p>
                        <div className={styles.heroMeta}>
                            <span className={styles.metaItem}>{t('teams.register')}</span>
                            <span className={styles.metaItem}>{t('teams.slotsLeft', { count: slotsLeft })}</span>
                        </div>
                        <Link href={getChampionshipRegisterUrl(locale)} className={styles.cta}>
                            {t('teams.register')}
                        </Link>
                    </div>
                </section>

                <section className={styles.teamsSection}>
                    <div className={styles.container}>
                        {teams.length === 0 ? (
                            <div className={styles.emptyState}>
                                <div className={styles.emptyIcon}>🏁</div>
                                <h2 className={styles.emptyTitle}>{t('teams.noTeamsYet')}</h2>
                            <Link href={getChampionshipRegisterUrl(locale)} className={styles.emptyCta}>
                                {t('teams.register')}
                            </Link>
                            </div>
                        ) : (
                            <div className={styles.teamsGrid}>
                                {teams.map(team => (
                                    <article key={team.id} className={styles.teamCard}>
                                        <div className={styles.teamCardHeader}>
                                            {team.logo_url ? (
                                                <Image
                                                    src={team.logo_url}
                                                    alt={team.name}
                                                    width={64}
                                                    height={64}
                                                    className={styles.teamLogo}
                                                    unoptimized
                                                />
                                            ) : (
                                                <div className={styles.teamLogoFallback}>
                                                    {team.tag.slice(0, 2).toUpperCase()}
                                                </div>
                                            )}
                                            <div className={styles.teamCardTitle}>
                                                <h3 className={styles.teamName}>{team.name}</h3>
                                                <span className={styles.teamTag}>{team.tag}</span>
                                            </div>
                                        </div>

                                        <div className={styles.teamCardBody}>
                                            <div className={styles.infoRow}>
                                                <span className={styles.infoLabel}>{t('teams.captain')}</span>
                                                <span className={styles.infoValue}>{team.captain.name}</span>
                                            </div>
                                            <div className={styles.infoRow}>
                                                <span className={styles.infoLabel}>Riot ID</span>
                                                <span className={styles.infoValue}>{team.captain.riot_id}</span>
                                            </div>
                                            <div className={styles.infoRow}>
                                                <span className={styles.infoLabel}>{t('teams.rank')}</span>
                                                <span className={`${styles.rankBadge} ${rankClass(team.captain.rank)}`}>
                                                    {team.captain.rank}
                                                </span>
                                            </div>
                                            <div className={styles.infoRow}>
                                                <span className={styles.infoLabel}>{t('teams.roster')}</span>
                                                <span className={styles.infoValue}>{team.player_count}/7</span>
                                            </div>
                                            {(() => {
                                                const vc = videoCounts.get(team.id);
                                                if (!vc) return null;
                                                if (vc.approved === 0 || vc.approved < vc.total) return null;
                                                return (
                                                    <div className={styles.videoBadge}>
                                                        <span className={styles.videoBadgeIcon} aria-hidden="true">🎥</span>
                                                        <span className={styles.videoBadgeText}>
                                                            {t('teams.videoBadge', { approved: vc.approved, total: vc.total })}
                                                        </span>
                                                    </div>
                                                );
                                            })()}
                                            <TeamRoster
                                                teamId={team.id}
                                                players={team.players}
                                                viewLabel={t('teams.viewRoster')}
                                                hideLabel={t('teams.hideRoster')}
                                                regionLabel={t('teams.rosterRegion', { team: team.name })}
                                                noPlayersLabel={t('teams.noPlayers')}
                                            />
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                    </div>
                </section>
            </main>
            <Footer />
        </>
    );
}
