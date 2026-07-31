import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { sql } from '@/lib/db';
import { getChampionshipPricing } from '@/lib/pricing';
import { getChampionshipRegisterUrl, getChampionshipTeamsUrl } from '@/lib/championship-urls';
import styles from './campeonato.module.css';
import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'championship' });
    return {
        title: `${t('title')} | VRadar`,
        description: t('description'),
    };
}

interface ChampionshipInfo {
    id: number | null;
    name: string;
    description: string;
    starts_at: string | null;
    ends_at: string | null;
    registration_closes_at: string | null;
    max_teams: number;
    prize_pool: string | null;
    format: string | null;
    rules_url: string | null;
    registered_count: number;
}

async function getChampionshipInfo(): Promise<ChampionshipInfo> {
    try {
        const result = await sql`
            SELECT id, name, description, starts_at, ends_at, registration_closes_at,
                   max_teams, prize_pool, format, rules_url,
                   (SELECT COUNT(*) FROM teams WHERE championship_id = championships.id) as registered_count
            FROM championships
            WHERE is_active = true
            ORDER BY created_at DESC
            LIMIT 1
        `;
        if (Array.isArray(result) && result.length > 0) {
            const row = result[0] as Record<string, unknown>;
            return {
                id: row.id as number | null,
                name: (row.name as string) || 'VRadar Cup 2026',
                description: (row.description as string) || '',
                starts_at: (row.starts_at as string | null),
                ends_at: (row.ends_at as string | null),
                registration_closes_at: (row.registration_closes_at as string | null),
                max_teams: (row.max_teams as number) || 32,
                prize_pool: (row.prize_pool as string | null),
                format: (row.format as string | null),
                rules_url: (row.rules_url as string | null),
                registered_count: Number(row.registered_count || 0),
            };
        }
    } catch {
        // Fallback to static content if DB or table isn't available yet
    }
    return {
        id: null,
        name: 'VRadar Cup 2026',
        description: 'O campeonato oficial de Valorant da VRadar. 32 times competindo pelo título e pela premiação total. Formato eliminatório, transmissão ao vivo e muita competitividade.',
        starts_at: null,
        ends_at: null,
        registration_closes_at: null,
        max_teams: 32,
        prize_pool: 'R$ 5.000',
        format: 'Eliminatório',
        rules_url: null,
        registered_count: 0,
    };
}

function daysUntil(dateStr: string | null): number | null {
    if (!dateStr) return null;
    const end = new Date(dateStr);
    const now = new Date();
    const diff = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : null;
}

export default async function ChampionshipPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'championship' });
    const info = await getChampionshipInfo();
    const pricing = getChampionshipPricing(locale);
    const slotsLeft = Math.max(0, info.max_teams - info.registered_count);
    const daysLeft = daysUntil(info.registration_closes_at);

    return (
        <>
            <Header />
            <main id="main-content" className={styles.page}>
                <div className={styles.heroBackground} aria-hidden="true" />
                <div className={styles.heroGrid} aria-hidden="true" />

                <section className={styles.hero}>
                    <div className={styles.heroInner}>
                        <span className={styles.badge}>Valorant • 2026</span>
                        <h1 className={styles.title}>{info.name}</h1>
                        <p className={styles.subtitle}>{t('subtitle')}</p>
                        <p className={styles.description}>{info.description || t('description')}</p>

                        <div className={styles.ctas}>
                            <Link href={getChampionshipRegisterUrl(locale)} className={styles.ctaPrimary}>
                                {t('register.submit')}
                            </Link>
                            <Link href={getChampionshipTeamsUrl(locale)} className={styles.ctaSecondary}>
                                {t('teams.title')}
                            </Link>
                        </div>

                        {(daysLeft !== null && daysLeft > 0) && (
                            <p className={styles.countdown}>
                                {locale === 'pt'
                                    ? `Inscrições encerram em ${daysLeft} dia${daysLeft > 1 ? 's' : ''}`
                                    : `Registration closes in ${daysLeft} day${daysLeft > 1 ? 's' : ''}`}
                            </p>
                        )}
                    </div>
                </section>

                <section className={styles.highlights}>
                    <div className={styles.container}>
                        <div className={styles.highlightsGrid}>
                            <div className={styles.highlightCard}>
                                <div className={styles.highlightIcon}>🏆</div>
                                <div className={styles.highlightLabel}>{t('highlights.prize')}</div>
                                <div className={styles.highlightValue}>{info.prize_pool || '—'}</div>
                            </div>
                            <div className={styles.highlightCard}>
                                <div className={styles.highlightIcon}>🎮</div>
                                <div className={styles.highlightLabel}>{t('highlights.teams')}</div>
                                <div className={styles.highlightValue}>{info.max_teams}</div>
                            </div>
                            <div className={styles.highlightCard}>
                                <div className={styles.highlightIcon}>⚔️</div>
                                <div className={styles.highlightLabel}>{t('highlights.format')}</div>
                                <div className={styles.highlightValue}>{info.format || '—'}</div>
                            </div>
                            <div className={styles.highlightCard}>
                                <div className={styles.highlightIcon}>🎟️</div>
                                <div className={styles.highlightLabel}>{t('highlights.slots')}</div>
                                <div className={styles.highlightValue}>{slotsLeft}</div>
                            </div>
                        </div>
                    </div>
                </section>

                <section className={styles.details}>
                    <div className={styles.container}>
                        <div className={styles.detailsGrid}>
                            <div className={styles.detailCard}>
                                <h2 className={styles.detailTitle}>{t('register.fee')}</h2>
                                <p className={styles.detailText}>
                                    {locale === 'pt'
                                        ? `Taxa de inscrição por time: `
                                        : `Entry fee per team: `}
                                    <strong className={styles.fee}>{pricing.display}</strong>
                                </p>
                                <Link href={getChampionshipRegisterUrl(locale)} className={styles.detailCta}>
                                    {t('register.submit')}
                                </Link>
                            </div>

                            {info.rules_url && (
                                <div className={styles.detailCard}>
                                    <h2 className={styles.detailTitle}>
                                        {locale === 'pt' ? 'Regulamento' : 'Rules'}
                                    </h2>
                                    <p className={styles.detailText}>
                                        {locale === 'pt'
                                            ? 'Leia o regulamento completo do campeonato antes de se inscrever.'
                                            : 'Read the full championship rules before registering.'}
                                    </p>
                                    <a
                                        href={info.rules_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.detailCta}
                                    >
                                        {locale === 'pt' ? 'Abrir regulamento' : 'Open rules'}
                                    </a>
                                </div>
                            )}

                            <div className={styles.detailCard}>
                                <h2 className={styles.detailTitle}>{t('teams.title')}</h2>
                                <p className={styles.detailText}>
                                    {locale === 'pt'
                                        ? 'Acompanhe os times já confirmados e se prepare para a competição.'
                                        : 'Follow the confirmed teams and get ready for the competition.'}
                                </p>
                                <Link href={getChampionshipTeamsUrl(locale)} className={styles.detailCta}>
                                    {t('teams.title')}
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>

                <section className={styles.sponsor}>
                    <div className={styles.container}>
                        <div className={styles.sponsorCard}>
                            <div className={styles.sponsorContent}>
                                <h2 className={styles.sponsorTitle}>VRadar</h2>
                                <p className={styles.sponsorText}>
                                    {locale === 'pt'
                                        ? 'O campeonato oficial da ferramenta de acessibilidade visual para jogadores surdos.'
                                        : 'The official championship of the visual accessibility tool for deaf gamers.'}
                                </p>
                            </div>
                            <Image
                                src="/images/logo-vradar.png"
                                alt="VRadar"
                                width={120}
                                height={120}
                                className={styles.sponsorLogo}
                            />
                        </div>
                    </div>
                </section>
            </main>
            <Footer />
        </>
    );
}
