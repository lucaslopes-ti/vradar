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
import { buildNoIndexMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'championship' });
    return {
        // Post-checkout confirmation screen: private, never indexed.
        ...buildNoIndexMetadata(`${t('success.title')} | VRadar`),
    };
}

type TeamStatus = 'pending_payment' | 'pending_approval' | 'approved' | 'rejected' | 'disqualified';
type PaymentStatus = 'pending' | 'paid';

interface Team {
    id: number;
    name: string;
    tag: string;
    logo_url: string | null;
    status: TeamStatus;
    payment_status: PaymentStatus;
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
            SELECT id, name, tag, logo_url, status, payment_status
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
                status: row.status as TeamStatus,
                payment_status: row.payment_status as PaymentStatus,
            };
        }
    } catch {
        // Fallback if DB/table unavailable
    }
    return null;
}

const STATUS_BADGE_CLASS: Record<TeamStatus, string> = {
    pending_payment: styles.badgePendingPayment,
    pending_approval: styles.badgePendingApproval,
    approved: styles.badgeApproved,
    rejected: styles.badgeRejected,
    disqualified: styles.badgeDisqualified,
};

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

    // Determine the display state from the real team status/payment.
    // A registration is only a confirmed participant when status === 'approved'
    // AND payment_status === 'paid'. We never treat a just-created registration
    // (pending_payment) as a participant.
    const statusKey = team ? team.status : null;
    const isConfirmed = team?.status === 'approved' && team?.payment_status === 'paid';

    const statusIcon = statusKey ? t(`success.status.${statusKey}.icon`) : '✅';
    const statusTitle = statusKey ? t(`success.status.${statusKey}.title`) : t('success.title');
    const statusBadge = statusKey ? t(`success.status.${statusKey}.badge`) : t('success.subtitle');
    const statusDescription = statusKey
        ? t(`success.status.${statusKey}.description`)
        : (team ? t('success.genericSubtitle') : t('success.next'));
    const badgeClass = statusKey ? STATUS_BADGE_CLASS[statusKey] : styles.badge;

    return (
        <>
            <Header />
            <main id="main-content" className={styles.page}>
                <div className={styles.background} aria-hidden="true" />
                <div className={styles.grid} aria-hidden="true" />

                <div className={styles.container}>
                    <div className={styles.card}>
                        <div className={styles.icon} aria-hidden="true">{statusIcon}</div>
                        <h1 className={styles.title}>{statusTitle}</h1>
                        {team ? (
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
                        ) : (
                            <p className={styles.subtitle}>{t('success.genericSubtitle')}</p>
                        )}

                        <span className={`${styles.badge} ${badgeClass}`}>{statusBadge}</span>
                        <p className={styles.description}>{statusDescription}</p>

                        {isConfirmed ? (
                            <div className={styles.videoCta}>
                                <div className={styles.videoCtaIcon} aria-hidden="true">🎥</div>
                                <h2 className={styles.videoCtaTitle}>
                                    {t('success.videoPortalTitle')}
                                </h2>
                                <p className={styles.videoCtaDescription}>
                                    {t('success.videoPortalDescription')}
                                </p>
                                <Link href={`/${locale}/campeonato/videos`} className={styles.videoCtaButton}>
                                    {t('success.button')} →
                                </Link>
                            </div>
                        ) : (
                            <div className={styles.videoCtaLocked}>
                                <div className={styles.videoCtaIcon} aria-hidden="true">🎥</div>
                                <h2 className={styles.videoCtaTitle}>
                                    {t('success.videoPortalTitle')}
                                </h2>
                                <p className={styles.videoCtaDescription}>
                                    {t('success.videoPortalLocked')}
                                </p>
                            </div>
                        )}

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