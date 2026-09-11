import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { sql } from '@/lib/db';
import { getChampionshipPricing } from '@/lib/pricing';
import { applyPrizePoolShare } from '@/lib/round-robin';
import { getChampionshipRegisterUrl, getChampionshipTeamsUrl } from '@/lib/championship-urls';
import Countdown from './_components/Countdown';
import PrizeSimulator from './_components/PrizeSimulator';
import MatchTable from './_components/MatchTable';
import styles from './campeonato.module.css';
import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'campeonato' });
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
                   (SELECT COUNT(*) FROM teams WHERE championship_id = championships.id AND payment_status = 'paid') as registered_count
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
        description: 'A copa de Valorant da comunidade surda brasileira.',
        starts_at: null,
        ends_at: null,
        registration_closes_at: null,
        max_teams: 32,
        prize_pool: null,
        format: 'Group stage',
        rules_url: null,
        registered_count: 0,
    };
}

function formatDate(dateStr: string | null, locale: string): string | null {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function daysUntil(dateStr: string | null): number | null {
    if (!dateStr) return null;
    const end = new Date(dateStr);
    const now = new Date();
    const diff = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : null;
}


function StepCard({
    step,
    index,
    isLast,
}: {
    step: { title: string; text: string };
    index: number;
    isLast: boolean;
}) {
    return (
        <div className={styles.stepCard}>
            <div className={styles.stepNumber} aria-hidden="true">
                {index + 1}
            </div>
            <div className={styles.stepContent}>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepText}>{step.text}</p>
            </div>
            {!isLast && <div className={styles.stepConnector} aria-hidden="true" />}
        </div>
    );
}

function PhaseItem({
    phase,
    isLast,
    phaseLabel,
}: {
    phase: { title: string; text: string };
    isLast: boolean;
    phaseLabel: string;
}) {
    return (
        <div className={styles.phaseItem}>
            <div className={styles.phaseMarker} aria-hidden="true">
                <span className={styles.phaseDot} />
                {!isLast && <span className={styles.phaseLine} />}
            </div>
            <div className={styles.phaseContent}>
                <span className={styles.phaseIndex}>{phaseLabel}</span>
                <h3 className={styles.phaseTitle}>{phase.title}</h3>
                <p className={styles.phaseText}>{phase.text}</p>
            </div>
        </div>
    );
}

function FaqItem({
    item,
}: {
    item: { question: string; answer: string };
}) {
    return (
        <details className={styles.faqItem}>
            <summary className={styles.faqQuestion}>
                {item.question}
                <svg className={styles.faqIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M6 9l6 6 6-6" />
                </svg>
            </summary>
            <div className={styles.faqAnswer}>
                <p>{item.answer}</p>
            </div>
        </details>
    );
}

export default async function ChampionshipPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'campeonato' });
    const info = await getChampionshipInfo();
    // Mercado Pago championship checkout is BRL-only; keep the displayed fee
    // aligned with the amount sent by the registration API.
    const pricing = getChampionshipPricing('pt');
    const currentPoolCents = applyPrizePoolShare(info.registered_count * pricing.amount);
    const slotsLeft = Math.max(0, info.max_teams - info.registered_count);
    const daysLeft = daysUntil(info.registration_closes_at);
    const tournamentDate = formatDate(info.starts_at, locale);
    const steps = t.raw('registration.steps') as Array<{ title: string; text: string }>;
    const phases = t.raw('schedule.phases') as Array<{ title: string; text: string }>;
    const faqItems = t.raw('faq.items') as Array<{ question: string; answer: string }>;
    const rules = t.raw('rules.items') as string[];

    return (
        <>
            <Header />
            <main id="main-content" className={styles.page}>
                <div className={styles.heroBackground} aria-hidden="true" />
                <div className={styles.heroGrid} aria-hidden="true" />

                <section className={styles.hero} aria-labelledby="hero-title">
                    <div className={styles.heroInner}>
                        <span className={styles.badge}>{t('badge')}</span>
                        <h1 id="hero-title" className={styles.title}>
                            {t('subtitle')}
                        </h1>
                        <p className={styles.subtitle}>{t('description')}</p>
                        <p className={styles.tournamentDate}>
                            <span aria-hidden="true">📅</span>
                            {t('hero.tournamentDate')}
                        </p>

                        <div className={styles.ctas}>
                            <Link href={getChampionshipRegisterUrl(locale)} className={styles.ctaPrimary}>
                                <span aria-hidden="true">🎮</span>
                                {t('hero.ctaRegister')}
                            </Link>
                            <Link href={getChampionshipTeamsUrl(locale)} className={styles.ctaSecondary}>
                                <span aria-hidden="true">🏆</span>
                                {t('hero.ctaTeams')}
                            </Link>
                        </div>

                        {info.ends_at && (
                            <Countdown
                                targetDate={info.ends_at}
                                label={locale === 'pt' ? 'Torneio termina em' : 'Tournament ends in'}
                                locale={locale}
                            />
                        )}

                        {daysLeft !== null && (
                            <p className={styles.countdownNote}>
                                {t('hero.countdown', { days: daysLeft })}
                                <span aria-hidden="true"> · {t('hero.slots', { count: slotsLeft })}</span>
                            </p>
                        )}
                    </div>
                </section>

                <section className={styles.bonus} aria-labelledby="bonus-title">
                    <div className={styles.container}>
                        <div className={styles.bonusCard}>
                            <div className={styles.bonusIcon} aria-hidden="true">🎁</div>
                            <div className={styles.bonusContent}>
                                <h2 id="bonus-title" className={styles.bonusTitle}>{t('bonus.title')}</h2>
                                <p className={styles.bonusText}>{t('bonus.text')}</p>
                                <div className={styles.bonusAlert} role="note" aria-labelledby="bonus-requirement-title">
                                    <span className={styles.bonusAlertIcon} aria-hidden="true">!</span>
                                    <div>
                                        <h3 id="bonus-requirement-title" className={styles.bonusAlertTitle}>{t('bonus.requirementTitle')}</h3>
                                        <p className={styles.bonusAlertText}>{t('bonus.requirementText')}</p>
                                    </div>
                                </div>
                            </div>
                            <Link href={`/${locale}/#pricing`} className={styles.bonusCta}>
                                <span aria-hidden="true">📱</span>
                                {t('bonus.cta')}
                            </Link>
                        </div>
                    </div>
                </section>

                <section className={styles.prizes} aria-labelledby="prizes-title">
                    <div className={styles.container}>
                        <div className={styles.sectionHeader}>
                            <span className={styles.sectionEyebrow}>{t('prizes.subtitle')}</span>
                            <h2 id="prizes-title" className={styles.sectionTitle}>{t('prizes.title')}</h2>
                            <p className={styles.sectionDescription}>{t('prizes.formula')}</p>
                        </div>

                        <PrizeSimulator
                            locale={locale}
                            feeAmountCents={pricing.amount}
                            currency={pricing.currency}
                            maxTeams={info.max_teams}
                            registeredCount={info.registered_count}
                            currentPoolCents={currentPoolCents}
                            feeFormatted={pricing.display}
                            strings={{
                                simulatorLabel: t('prizes.simulatorLabel'),
                                poolLabel: t('prizes.poolLabel'),
                                splitLabel: t('prizes.splitLabel'),
                                note: t('prizes.note'),
                                current: t('prizes.current', { count: info.registered_count }),
                                currentPool: String(t.raw('prizes.currentPool')),
                                currentEmpty: t('prizes.currentEmpty'),
                                fee: t('prizes.fee', { amount: pricing.display }),
                                formula: t('prizes.formula'),
                                place1: t('prizes.place1'),
                                place2: t('prizes.place2'),
                                place3: t('prizes.place3'),
                                place4: t('prizes.place4'),
                                threshold: t('prizes.threshold'),
                                thresholdBadge: t('prizes.thresholdBadge'),
                            }}
                        />
                    </div>
                </section>

                <section className={styles.format} aria-labelledby="format-title">
                    <div className={styles.container}>
                        <div className={styles.sectionHeader}>
                            <span className={styles.sectionEyebrow}>{t('format.subtitle')}</span>
                            <h2 id="format-title" className={styles.sectionTitle}>{t('format.title')}</h2>
                            <p className={styles.sectionDescription}>{t('format.description')}</p>
                        </div>

                        <MatchTable
                            strings={{
                                groupsTitle: t('format.groupsTitle'),
                                groupLabel: t('format.groupLabel'),
                                matchesTitle: t('format.matchesTitle'),
                                saturdayLabel: t('format.saturdayLabel'),
                                groupStageLabel: t('format.groupStageLabel'),
                                matchLabel: t('format.matchLabel'),
                                formatNote: t('format.formatNote'),
                                sundayLabel: t('format.sundayLabel'),
                                finalsTitle: t('format.finalsTitle'),
                                semiLabel: t('format.semiLabel'),
                                thirdPlaceLabel: t('format.thirdPlaceLabel'),
                                grandFinalLabel: t('format.grandFinalLabel'),
                                technicalBreakLabel: t('format.technicalBreakLabel'),
                                pickBanNote: t('format.pickBanNote'),
                                grandFinalPrepNote: t('format.grandFinalPrepNote'),
                                fifteenMinutes: t('format.fifteenMinutes'),
                                md1: t('format.md1'),
                                md3: t('format.md3'),
                                firstPlace: t('format.firstPlace'),
                                secondPlace: t('format.secondPlace'),
                                winner: t('format.winner'),
                                loser: t('format.loser'),
                                goesToFinal: t('format.goesToFinal'),
                                definesThird: t('format.definesThird'),
                            }}
                        />

                        <div className={styles.formatGrid}>
                            <div className={styles.formatCard}>
                                <div className={styles.formatIcon} aria-hidden="true">⚖️</div>
                                <h3 className={styles.formatCardTitle}>{t('format.tiebreakers.title')}</h3>
                                <ul className={styles.formatList}>
                                    {(t.raw('format.tiebreakers.items') as string[]).map((item, idx) => (
                                        <li key={idx}>{item}</li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                </section>

                <section className={styles.registration} aria-labelledby="registration-title">
                    <div className={styles.container}>
                        <div className={styles.sectionHeader}>
                            <span className={styles.sectionEyebrow}>{t('registration.subtitle')}</span>
                            <h2 id="registration-title" className={styles.sectionTitle}>{t('registration.title')}</h2>
                            <p className={styles.sectionDescription}>{t('registration.leader')}</p>
                        </div>

                        <div className={styles.steps}>
                            {steps.map((step, index) => (
                                <StepCard
                                    key={index}
                                    step={step}
                                    index={index}
                                    isLast={index === steps.length - 1}
                                />
                            ))}
                        </div>

                        <div className={styles.videoCard}>
                            <div className={styles.videoIcon} aria-hidden="true">🎥</div>
                            <div className={styles.videoContent}>
                                <h3 className={styles.videoTitle}>{t('registration.video.title')}</h3>
                                <p className={styles.videoText}>{t('registration.video.description')}</p>
                                <div className={styles.videoSpecs}>
                                    <span className={styles.videoSpec}>✅ {t('registration.video.maxDuration')}</span>
                                    <span className={styles.videoSpec}>✅ {t('registration.video.maxSize')}</span>
                                    <span className={styles.videoSpec}>✅ {t('registration.video.format')}</span>
                                    <span className={styles.videoSpec}>🔒 {t('registration.video.retention')}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section className={styles.rules} aria-labelledby="rules-title">
                    <div className={styles.container}>
                        <div className={styles.sectionHeader}>
                            <h2 id="rules-title" className={styles.sectionTitle}>{t('rules.title')}</h2>
                        </div>
                        <ul className={styles.rulesList}>
                            {rules.map((rule, index) => (
                                <li key={index} className={styles.ruleItem}>
                                    <span className={styles.ruleBullet} aria-hidden="true">✓</span>
                                    {rule}
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section className={styles.schedule} aria-labelledby="schedule-title">
                    <div className={styles.container}>
                        <div className={styles.sectionHeader}>
                            <span className={styles.sectionEyebrow}>{t('schedule.subtitle')}</span>
                            <h2 id="schedule-title" className={styles.sectionTitle}>{t('schedule.title')}</h2>
                        </div>
                        <div className={styles.phases}>
                            {phases.map((phase, index) => (
                                <PhaseItem
                                    key={index}
                                    phase={phase}
                                    isLast={index === phases.length - 1}
                                    phaseLabel={t('schedule.phase', { number: index + 1 })}
                                />
                            ))}

                        </div>
                    </div>
                </section>

                <section className={styles.faq} aria-labelledby="faq-title">
                    <div className={styles.container}>
                        <div className={styles.sectionHeader}>
                            <h2 id="faq-title" className={styles.sectionTitle}>{t('faq.title')}</h2>
                        </div>
                        <div className={styles.faqList}>
                            {faqItems.map((item, index) => (
                                <FaqItem key={index} item={item} />
                            ))}
                        </div>
                    </div>
                </section>

                <section className={styles.lgpd} aria-labelledby="lgpd-title">
                    <div className={styles.container}>
                        <div className={styles.lgpdCard}>
                            <div className={styles.lgpdIcon} aria-hidden="true">🔒</div>
                            <div className={styles.lgpdContent}>
                                <h2 id="lgpd-title" className={styles.lgpdTitle}>{t('lgpd.title')}</h2>
                                <p className={styles.lgpdText}>{t('lgpd.text')}</p>
                                <Link
                                    href={`/${locale}/privacidade`}
                                    className={styles.lgpdLink}
                                >
                                    {t('lgpd.link')}
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>

                <section className={styles.sponsor} aria-labelledby="sponsor-title">
                    <div className={styles.container}>
                        <div className={styles.sponsorCard}>
                            <div className={styles.sponsorContent}>
                                <span className={styles.sponsorEyebrow}>{t('footer.sponsor')}</span>
                                <h2 id="sponsor-title" className={styles.sponsorTitle}>VRadar</h2>
                                <p className={styles.sponsorText}>{t('description')}</p>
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
