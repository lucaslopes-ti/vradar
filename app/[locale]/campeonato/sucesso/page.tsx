import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import Image from 'next/image';
import { cookies } from 'next/headers';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { sql } from '@/lib/db';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { getChampionshipTeamsUrl } from '@/lib/championship-urls';
import styles from './sucesso.module.css';
import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'championship' });
    return {
        title: `${t('success.title')} | VRadar`,
    };
}

interface Team {
    id: number;
    name: string;
    tag: string;
    logo_url: string | null;
}

async function getTeamForUser(teamId: string | null, userId: number | null): Promise<Team | null> {
    if (!teamId) return null;
    const id = Number(teamId);
    if (!Number.isInteger(id) || id <= 0) return null;
    try {
        // Only return the team if it belongs to the logged-in user (captain)
        // This prevents team ID enumeration via the success URL
        if (!userId) return null;
        const result = await sql`
            SELECT id, name, tag, logo_url
            FROM teams
            WHERE id = ${id} AND captain_user_id = ${userId}
            LIMIT 1
        `;
        if (Array.isArray(result) && result.length > 0) {
            const row = result[0] as Record<string, unknown>;
            return {
                id: row.id as number,
                name: row.name as string,
                tag: row.tag as string,
                logo_url: (row.logo_url as string | null) || null,
            };
        }
    } catch {
        // Fallback if DB/table unavailable
    }
    return null;
}

export default async function SuccessPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ team_id?: string }> }) {
    const { locale } = await params;
    const { team_id } = await searchParams;
    const t = await getTranslations({ locale, namespace: 'championship' });

    // Identify the logged-in user via the auth cookie
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    const payload = token ? verifyToken(token) : null;
    const userId = payload?.userId ?? null;

    const team = await getTeamForUser(team_id || null, userId);

    return (
        <>
            <Header />
            <main id="main-content" className={styles.page}>
                <div className={styles.background} aria-hidden="true" />
                <div className={styles.grid} aria-hidden="true" />

                <div className={styles.container}>
                    <div className={styles.card}>
                        <div className={styles.icon}>✅</div>
                        <h1 className={styles.title}>{t('success.title')}</h1>
                        {team ? (
                            <>
                                <div className={styles.team}>
                                    {team.logo_url ? (
                                        <Image
                                            src={team.logo_url}
                                            alt={team.name}
                                            width={64}
                                            height={64}
                                            className={styles.logo}
                                            unoptimized
                                        />
                                    ) : (
                                        <div className={styles.logoFallback}>{team.tag.slice(0, 2).toUpperCase()}</div>
                                    )}
                                    <div className={styles.teamInfo}>
                                        <span className={styles.teamName}>{team.name}</span>
                                        <span className={styles.teamTag}>{team.tag}</span>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <p className={styles.subtitle}>{t('success.subtitle')}</p>
                        )}

                        <span className={styles.badge}>{t('success.subtitle')}</span>
                        <p className={styles.description}>{t('success.next')}</p>

                        <div className={styles.videoCta}>
                            <div className={styles.videoCtaIcon} aria-hidden="true">🎥</div>
                            <h2 className={styles.videoCtaTitle}>
                                {locale === 'pt' ? 'Próximo passo: enviar vídeos em Libras' : 'Next step: send Libras videos'}
                            </h2>
                            <p className={styles.videoCtaDescription}>
                                {locale === 'pt'
                                    ? 'Cada jogador (incluindo você, o líder) precisa enviar um vídeo curto em Libras se apresentando. Os vídeos são revisados pela nossa equipe em até 48h e armazenados de forma criptografada.'
                                    : 'Each player (including you, the leader) must send a short video in Libras introducing themselves. Videos are reviewed within 48h and stored encrypted.'}
                            </p>
                            <Link href={`/${locale}/campeonato/videos`} className={styles.videoCtaButton}>
                                {locale === 'pt' ? 'Enviar vídeos agora →' : 'Send videos now →'}
                            </Link>
                        </div>

                        <Link href={getChampionshipTeamsUrl(locale)} className={styles.secondaryCta}>
                            {t('success.viewTeams')}
                        </Link>
                    </div>
                </div>
            </main>
            <Footer />
        </>
    );
}
