'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { VALORANT_RANKS } from '@/lib/api-types';
import { getChampionshipPricing } from '@/lib/pricing';
import { getChampionshipRegisterUrl, getChampionshipTeamsUrl } from '@/lib/championship-urls';
import styles from './inscrever.module.css';

interface PlayerFormData {
    full_name: string;
    valorant_nick: string;
    riot_id: string;
    rank: string;
    email: string;
    role: 'captain' | 'starter' | 'reserve';
}

interface TeamFormData {
    team_name: string;
    team_tag: string;
    contact_whatsapp: string;
    contact_email: string;
    contact_discord: string;
    logo_url: string;
}

interface ApiErrorResponse {
    status: 'error';
    message: string;
}

interface ApiSuccessResponse {
    status: 'success';
    checkoutUrl: string;
    teamId: number;
    payLater?: boolean;
}

const EMPTY_PLAYER: PlayerFormData = {
    full_name: '',
    valorant_nick: '',
    riot_id: '',
    rank: '',
    email: '',
    role: 'starter',
};

const MAX_RESERVES = 2;

function isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidTag(tag: string): boolean {
    return /^[A-Za-z0-9]+$/.test(tag);
}


export default function RegisterPage() {
    const t = useTranslations('championship');
    const locale = useLocale();
    // Mercado Pago championship checkout is BRL-only.
    const pricing = getChampionshipPricing('pt');

    const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
    const [team, setTeam] = useState<TeamFormData>({
        team_name: '',
        team_tag: '',
        contact_whatsapp: '',
        contact_email: '',
        contact_discord: '',
        logo_url: '',
    });
    const [players, setPlayers] = useState<PlayerFormData[]>([
        { ...EMPTY_PLAYER, role: 'captain' },
        { ...EMPTY_PLAYER, role: 'starter' },
        { ...EMPTY_PLAYER, role: 'starter' },
        { ...EMPTY_PLAYER, role: 'starter' },
        { ...EMPTY_PLAYER, role: 'starter' },
    ]);
    const [hasReserve, setHasReserve] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
    const [consentAccepted, setConsentAccepted] = useState(false);
    const [consentOpen, setConsentOpen] = useState(false);
    const [registered, setRegistered] = useState<{ checkoutUrl: string; teamId: number } | null>(null);

    useEffect(() => {
        fetch('/api/me')
            .then(res => {
                if (res.ok) return res.json();
                throw new Error('Not authenticated');
            })
            .then(() => setIsLoggedIn(true))
            .catch(() => setIsLoggedIn(false));
    }, []);

    const updateTeam = (field: keyof TeamFormData, value: string) => {
        setTeam(prev => ({ ...prev, [field]: value }));
        if (validationErrors[field]) {
            setValidationErrors(prev => { const next = { ...prev }; delete next[field]; return next; });
        }
    };

    const updatePlayer = (index: number, field: keyof PlayerFormData, value: string) => {
        setPlayers(prev => prev.map((p, i) => i === index ? { ...p, [field]: value } : p));
        const key = `player-${index}-${field}`;
        if (validationErrors[key]) {
            setValidationErrors(prev => { const next = { ...prev }; delete next[key]; return next; });
        }
    };

    const toggleReserve = () => {
        if (hasReserve) {
            setPlayers(prev => prev.filter(p => p.role !== 'reserve'));
            setHasReserve(false);
        } else {
            setPlayers(prev => [...prev, { ...EMPTY_PLAYER, role: 'reserve' }]);
            setHasReserve(true);
        }
    };

    const addSecondReserve = () => {
        if (players.filter(p => p.role === 'reserve').length >= MAX_RESERVES) return;
        setPlayers(prev => [...prev, { ...EMPTY_PLAYER, role: 'reserve' }]);
    };

    const removeReserve = (index: number) => {
        setPlayers(prev => prev.filter((_, playerIndex) => playerIndex !== index));
        if (players.filter(p => p.role === 'reserve').length === 1) {
            setHasReserve(false);
        }
    };

    const validate = useCallback((): boolean => {
        const errors: Record<string, string> = {};

        if (team.team_name.trim().length < 2) {
            errors.team_name = t('validation.required');
        }
        if (team.team_tag.trim().length < 2 || team.team_tag.trim().length > 8) {
            errors.team_tag = t('validation.required');
        } else if (!isValidTag(team.team_tag.trim())) {
            errors.team_tag = t('validation.tagInvalid');
        }
        if (!team.contact_whatsapp.trim()) {
            errors.contact_whatsapp = t('validation.required');
        }
        if (!isValidEmail(team.contact_email.trim())) {
            errors.contact_email = t('validation.emailInvalid');
        }
        if (team.logo_url.trim() && !team.logo_url.trim().startsWith('http')) {
            errors.logo_url = t('validation.logoInvalid');
        }

        const captainCount = players.filter(p => p.role === 'captain').length;
        const starterCount = players.filter(p => p.role === 'starter').length;
        const reserveCount = players.filter(p => p.role === 'reserve').length;
        const totalPlayers = captainCount + starterCount + reserveCount;

        if (captainCount !== 1) errors.players = t('validation.captainCount');
        if (starterCount !== 4) errors.players = t('validation.starterCount');
        if (reserveCount > MAX_RESERVES) errors.players = t('validation.reserveCount');
        if (totalPlayers > 7) errors.players = t('validation.maxPlayers');

        players.forEach((p, idx) => {
            const prefix = `player-${idx}`;
            if (!p.full_name.trim()) errors[`${prefix}-full_name`] = t('validation.required');
            if (!p.valorant_nick.trim()) errors[`${prefix}-valorant_nick`] = t('validation.required');
            if (!p.riot_id.trim()) errors[`${prefix}-riot_id`] = t('validation.required');
            if (!p.rank) errors[`${prefix}-rank`] = t('validation.required');
            if (!p.email.trim()) {
                errors[`${prefix}-email`] = t('validation.required');
            } else if (!isValidEmail(p.email.trim())) {
                errors[`${prefix}-email`] = t('validation.emailInvalid');
            }
        });

        if (!consentAccepted) {
            errors.consent = t('validation.required');
        }

        setValidationErrors(errors);
        return Object.keys(errors).length === 0;
    }, [team, players, consentAccepted, t]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!validate()) {
            setError(t('register.errors.generic'));
            return;
        }

        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const isPayLater = submitter?.name === 'payLater';

        setSubmitting(true);
        try {
            const payload = {
                team_name: team.team_name.trim(),
                team_tag: team.team_tag.trim().toUpperCase(),
                contact_whatsapp: team.contact_whatsapp.trim(),
                contact_email: team.contact_email.trim(),
                contact_discord: team.contact_discord.trim(),
                logo_url: team.logo_url.trim(),
                players: players.map(p => ({
                    ...p,
                    full_name: p.full_name.trim(),
                    valorant_nick: p.valorant_nick.trim(),
                    riot_id: p.riot_id.trim(),
                    email: p.email.trim(),
                })),
                ...(isPayLater ? { payLater: true } : {}),
            };

            const res = await fetch('/api/championship/teams', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (res.status === 409) {
                setError(t('register.errors.teamExists'));
                return;
            }

            const data = (await res.json()) as ApiErrorResponse | ApiSuccessResponse;

            if (!res.ok || ('status' in data && data.status === 'error')) {
                const message = 'message' in data ? data.message : t('register.errors.generic');
                setError(message || t('register.errors.generic'));
                return;
            }

            if (data.payLater === true) {
                setRegistered({ checkoutUrl: data.checkoutUrl, teamId: data.teamId });
                return;
            }

            if ('checkoutUrl' in data && data.checkoutUrl) {
                window.location.href = data.checkoutUrl;
            } else {
                setError(t('register.errors.generic'));
            }
        } catch {
            setError(t('register.errors.generic'));
        } finally {
            setSubmitting(false);
        }
    };

    if (isLoggedIn === null) {
        return (
            <>
                <Header />
                <main id="main-content" className={styles.page}>
                    <div className={styles.loading}>
                        <div className={styles.spinner} aria-hidden="true" />
                        <p>{t('register.submitting')}</p>
                    </div>
                </main>
                <Footer />
            </>
        );
    }

    if (!isLoggedIn) {
        return (
            <>
                <Header />
                <main id="main-content" className={styles.page}>
                    <div className={styles.container}>
                        <div className={styles.loginCard}>
                            <h1 className={styles.loginTitle}>{t('register.title')}</h1>
                            <p className={styles.loginText}>
                                {t('register.loginRequired')}
                                <Link href={`/${locale}/login?redirect=${getChampionshipRegisterUrl(locale)}`} className={styles.loginLink}>
                                    {t('register.loginLink')}
                                </Link>
                            </p>
                            <p className={styles.loginText}>
                                <Link href={`/${locale}/registro?redirect=${getChampionshipRegisterUrl(locale)}`} className={styles.loginLink}>
                                    {t('register.registerLink')}
                                </Link>
                            </p>
                        </div>
                    </div>
                </main>
                <Footer />
            </>
        );
    }

    if (registered) {
        return (
            <>
                <Header />
                <main id="main-content" className={styles.page}>
                    <div className={styles.background} aria-hidden="true" />
                    <div className={styles.grid} aria-hidden="true" />

                    <div className={styles.container}>
                        <div className={styles.header}>
                            <h1 className={styles.title}>{t('register.successTitle')}</h1>
                            <p className={styles.subtitle}>{t('register.successSubtitle')}</p>
                        </div>

                        <div className={styles.successCard}>
                            <p className={styles.successText}>
                                {t('register.successText')}
                            </p>
                            <div className={styles.successActions}>
                                <button
                                    type="button"
                                    className={styles.submitButton}
                                    onClick={() => { window.location.href = registered.checkoutUrl; }}
                                >
                                    {t('register.successPayNow')}
                                </button>
                                <Link href={getChampionshipTeamsUrl(locale)} className={styles.successLink}>
                                    {t('register.successTeamsLink')}
                                </Link>
                            </div>
                        </div>
                    </div>
                </main>
                <Footer />
            </>
        );
    }

    const renderPlayerSection = (title: string, role: 'captain' | 'starter' | 'reserve', indices: number[]) => (
        <section className={styles.section} key={role}>
            <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>{title}</h2>
                {role === 'reserve' && (
                    <label className={styles.reserveToggle}>
                        <input
                            type="checkbox"
                            checked={hasReserve}
                            onChange={toggleReserve}
                            className={styles.reserveCheckbox}
                        />
                        <span className={styles.reserveToggleLabel}>
                            {hasReserve ? t('register.removeReserve') : t('register.addReserve')}
                        </span>
                    </label>
                )}
            </div>
            {indices.length === 0 && role === 'reserve' ? (
                <p className={styles.sectionNote}>{t('register.reserveHint')}</p>
            ) : (
                indices.map((index, roleIndex) => {
                    const player = players[index];
                    return (
                        <div className={styles.playerCard} key={`${role}-${index}`}>
                            <div className={styles.playerCardHeader}>
                                <span className={styles.playerRole}>
                                    {t(`register.roles.${player.role}`)} {role === 'reserve' ? roleIndex + 1 : index + 1}
                                </span>
                                {role === 'reserve' && (
                                    <button type="button" className={styles.consentToggle} onClick={() => removeReserve(index)}>
                                        {t('register.removeReserve')}
                                    </button>
                                )}
                            </div>
                            <div className={styles.playerGrid}>
                                <div className={styles.field}>
                                    <label htmlFor={`full_name-${index}`} className={styles.label}>
                                        {t('register.fields.fullName')}
                                    </label>
                                    <input
                                        id={`full_name-${index}`}
                                        type="text"
                                        value={player.full_name}
                                        onChange={e => updatePlayer(index, 'full_name', e.target.value)}
                                        className={`${styles.input} ${validationErrors[`player-${index}-full_name`] ? styles.inputError : ''}`}
                                        placeholder={t('register.fields.fullName')}
                                        required
                                        autoComplete="name"
                                        aria-invalid={!!validationErrors[`player-${index}-full_name`]}
                                        aria-describedby={validationErrors[`player-${index}-full_name`] ? `error-full_name-${index}` : undefined}
                                    />
                                </div>
                                <div className={styles.field}>
                                    <label htmlFor={`valorant_nick-${index}`} className={styles.label}>
                                        {t('register.fields.valorantNick')}
                                    </label>
                                    <input
                                        id={`valorant_nick-${index}`}
                                        type="text"
                                        value={player.valorant_nick}
                                        onChange={e => updatePlayer(index, 'valorant_nick', e.target.value)}
                                        className={`${styles.input} ${validationErrors[`player-${index}-valorant_nick`] ? styles.inputError : ''}`}
                                        placeholder={t('register.fields.valorantNick')}
                                        required
                                        aria-invalid={!!validationErrors[`player-${index}-valorant_nick`]}
                                    />
                                </div>
                                <div className={styles.field}>
                                    <label htmlFor={`riot_id-${index}`} className={styles.label}>
                                        {t('register.fields.riotId')}
                                    </label>
                                    <input
                                        id={`riot_id-${index}`}
                                        type="text"
                                        value={player.riot_id}
                                        onChange={e => updatePlayer(index, 'riot_id', e.target.value)}
                                        className={`${styles.input} ${validationErrors[`player-${index}-riot_id`] ? styles.inputError : ''}`}
                                         placeholder={t('register.fields.riotId')}
                                        required
                                        aria-invalid={!!validationErrors[`player-${index}-riot_id`]}
                                    />
                                </div>
                                <div className={styles.field}>
                                    <label htmlFor={`rank-${index}`} className={styles.label}>
                                        {t('register.fields.rank')}
                                    </label>
                                    <select
                                        id={`rank-${index}`}
                                        value={player.rank}
                                        onChange={e => updatePlayer(index, 'rank', e.target.value)}
                                        className={`${styles.select} ${validationErrors[`player-${index}-rank`] ? styles.inputError : ''}`}
                                        required
                                        aria-invalid={!!validationErrors[`player-${index}-rank`]}
                                    >
                                        <option value="">—</option>
                                        {VALORANT_RANKS.map(rank => (
                                            <option key={rank} value={rank}>{t(`register.ranks.${rank}`)}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className={`${styles.field} ${styles.fieldWide}`}>
                                    <label htmlFor={`email-${index}`} className={styles.label}>
                                        {t('register.fields.email')} <span className={styles.required} aria-hidden="true">*</span>
                                    </label>
                                    <input
                                        id={`email-${index}`}
                                        type="email"
                                        value={player.email}
                                        onChange={e => updatePlayer(index, 'email', e.target.value)}
                                        className={`${styles.input} ${validationErrors[`player-${index}-email`] ? styles.inputError : ''}`}
                                        placeholder={t('register.fields.email')}
                                        required
                                        autoComplete="email"
                                        aria-invalid={!!validationErrors[`player-${index}-email`]}
                                        aria-describedby={validationErrors[`player-${index}-email`] ? `error-email-${index}` : `help-email-${index}`}
                                    />
                                    <p className={styles.fieldHelper} id={`help-email-${index}`}>
                                        {locale === 'pt'
                                            ? 'Obrigatório. O sistema criará a conta VRadar Premium VIP usando este email.'
                                            : 'Required. The system will create the VRadar Premium VIP account using this email.'}
                                    </p>
                                </div>
                            </div>
                            {Object.keys(validationErrors).some(k => k.startsWith(`player-${index}`)) && (
                                <p className={styles.fieldError} id={`error-player-${index}`}>
                                    {t('register.errors.generic')}
                                </p>
                            )}
                        </div>
                    );
                })
            )}
            {role === 'reserve' && reserveIndices.length > 0 && reserveIndices.length < MAX_RESERVES && (
                <button type="button" className={styles.submitButtonSecondary} onClick={addSecondReserve}>
                    + {t('register.addSecondReserve')}
                </button>
            )}
        </section>
    );

    const captainIndex = players.findIndex(p => p.role === 'captain');
    const starterIndices = players.map((p, i) => p.role === 'starter' ? i : -1).filter(i => i !== -1);
    const reserveIndices = players.map((p, i) => p.role === 'reserve' ? i : -1).filter(i => i !== -1);

    return (
        <>
            <Header />
            <main id="main-content" className={styles.page}>
                <div className={styles.background} aria-hidden="true" />
                <div className={styles.grid} aria-hidden="true" />

                <div className={styles.container}>
                    <div className={styles.header}>
                        <h1 className={styles.title}>{t('register.title')}</h1>
                        <p className={styles.subtitle}>{t('register.subtitle')}</p>
                    </div>

                    <form onSubmit={handleSubmit} className={styles.form} noValidate>
                        <section className={styles.section}>
                            <h2 className={styles.sectionTitle}>{t('register.sectionTeam')}</h2>
                            <div className={styles.teamGrid}>
                                <div className={styles.field}>
                                    <label htmlFor="team_name" className={styles.label}>{t('register.fields.teamName')}</label>
                                    <input
                                        id="team_name"
                                        type="text"
                                        value={team.team_name}
                                        onChange={e => updateTeam('team_name', e.target.value)}
                                        className={`${styles.input} ${validationErrors.team_name ? styles.inputError : ''}`}
                                        placeholder={t('register.fields.teamName')}
                                        required
                                        aria-invalid={!!validationErrors.team_name}
                                    />
                                </div>
                                <div className={styles.field}>
                                    <label htmlFor="team_tag" className={styles.label}>{t('register.fields.teamTag')}</label>
                                    <input
                                        id="team_tag"
                                        type="text"
                                        value={team.team_tag}
                                        onChange={e => updateTeam('team_tag', e.target.value)}
                                        className={`${styles.input} ${validationErrors.team_tag ? styles.inputError : ''}`}
                                        placeholder={t('register.fields.teamTag')}
                                        maxLength={8}
                                        required
                                        aria-invalid={!!validationErrors.team_tag}
                                    />
                                </div>
                                <div className={styles.field}>
                                    <label htmlFor="contact_whatsapp" className={styles.label}>{t('register.fields.contactWhatsapp')}</label>
                                    <input
                                        id="contact_whatsapp"
                                        type="tel"
                                        value={team.contact_whatsapp}
                                        onChange={e => updateTeam('contact_whatsapp', e.target.value)}
                                        className={`${styles.input} ${validationErrors.contact_whatsapp ? styles.inputError : ''}`}
                                        placeholder={t('register.fields.contactWhatsapp')}
                                        required
                                        autoComplete="tel"
                                        aria-invalid={!!validationErrors.contact_whatsapp}
                                    />
                                    <label htmlFor="contact_email" className={styles.label}>
                                        {t('register.fields.contactEmail')} <span className={styles.required} aria-hidden="true">*</span>
                                    </label>
                                    <input
                                        id="contact_email"
                                        type="email"
                                        value={team.contact_email}
                                        onChange={e => updateTeam('contact_email', e.target.value)}
                                        className={`${styles.input} ${validationErrors.contact_email ? styles.inputError : ''}`}
                                        placeholder={t('register.fields.contactEmail')}
                                        required
                                        autoComplete="email"
                                        aria-invalid={!!validationErrors.contact_email}
                                    />
                                </div>
                                <div className={styles.field}>
                                    <label htmlFor="contact_discord" className={styles.label}>{t('register.fields.contactDiscord')}</label>
                                    <input
                                        id="contact_discord"
                                        type="text"
                                        value={team.contact_discord}
                                        onChange={e => updateTeam('contact_discord', e.target.value)}
                                        className={styles.input}
                                        placeholder={t('register.fields.contactDiscord')}
                                    />
                                </div>
                                <div className={`${styles.field} ${styles.fieldWide}`}>
                                    <label htmlFor="logo_url" className={styles.label}>{t('register.fields.logoUrl')}</label>
                                    <input
                                        id="logo_url"
                                        type="url"
                                        value={team.logo_url}
                                        onChange={e => updateTeam('logo_url', e.target.value)}
                                        className={`${styles.input} ${validationErrors.logo_url ? styles.inputError : ''}`}
                                        placeholder={t('register.fields.logoUrl')}
                                        aria-invalid={!!validationErrors.logo_url}
                                    />
                                </div>
                            </div>
                        </section>

                        <p className={styles.sectionNote}>{t('register.rosterHint')}</p>
                        {captainIndex !== -1 && renderPlayerSection(t('register.sectionCaptain'), 'captain', [captainIndex])}
                        {renderPlayerSection(t('register.sectionStarters'), 'starter', starterIndices)}
                        {renderPlayerSection(t('register.sectionReserve'), 'reserve', reserveIndices)}

                        <section className={styles.feeSection}>
                            <div className={styles.feeCard}>
                                <div>
                                    <h3 className={styles.feeTitle}>{t('register.fee')}</h3>
                                    <p className={styles.feeText}>{t('register.fee')}</p>
                                </div>
                                <div className={styles.feeValue}>{pricing.display}</div>
                            </div>
                        </section>

                        {error && (
                            <div className={styles.error} role="alert">
                                {error}
                            </div>
                        )}

                        <section className={styles.consentSection} aria-labelledby="consent-title">
                            <h2 id="consent-title" className={styles.sectionTitle}>
                                {locale === 'pt' ? 'Consentimento' : 'Consent'}
                            </h2>
                            <label className={styles.consentCheckbox}>
                                <input
                                    type="checkbox"
                                    checked={consentAccepted}
                                    onChange={e => setConsentAccepted(e.target.checked)}
                                    className={styles.consentCheckboxInput}
                                />
                                <span className={styles.consentCheckboxLabel}>
                                    {locale === 'pt' ? 'Li e aceito o ' : 'I have read and accept the '}
                                    <Link href={`/${locale}/termos`} target="_blank" rel="noopener noreferrer" className={styles.consentLink}>
                                        {locale === 'pt' ? 'Regulamento' : 'Rules'}
                                    </Link>
                                    {locale === 'pt' ? ' e o ' : ' and the '}
                                    <Link href={`/${locale}/privacidade`} target="_blank" rel="noopener noreferrer" className={styles.consentLink}>
                                        {locale === 'pt' ? 'Termo LGPD' : 'LGPD Policy'}
                                    </Link>
                                </span>
                            </label>
                            {consentOpen && (
                                <div className={styles.consentText} role="region" aria-label="Termo de consentimento">
                                    <p>
                                        {locale === 'pt'
                                            ? 'Ao enviar os vídeos em Libras, você declara que é a pessoa identificada como jogador(a) na inscrição do time e consente com o tratamento dos seus dados pessoais sensíveis (imagem, sinais em Libras) pela VRadar, para verificação da sua identidade na VRadar Cup 2026 (base legal: art. 11, I da LGPD).'
                                            : 'By sending the Libras videos you declare you are the person registered as a player and consent to VRadar processing your sensitive personal data (image, Libras signs) to verify your identity in VRadar Cup 2026 (legal basis: LGPD art. 11, I).'}
                                    </p>
                                    <p>
                                        {locale === 'pt'
                                            ? 'Os vídeos são eliminados automaticamente em até 7 dias após o encerramento do campeonato. Você pode solicitar eliminação antecipada por e-mail a privacidade@vradar.com.br.'
                                            : 'Videos are automatically deleted within 7 days after the tournament ends. You may request early deletion by email at privacidade@vradar.com.br.'}
                                    </p>
                                </div>
                            )}
                            <button
                                type="button"
                                className={styles.consentToggle}
                                onClick={() => setConsentOpen(o => !o)}
                                aria-expanded={consentOpen}
                                aria-controls="consent-text"
                            >
                                {locale === 'pt'
                                    ? (consentOpen ? 'Ocultar termo' : 'Ver termo de consentimento')
                                    : (consentOpen ? 'Hide consent text' : 'View consent text')}
                            </button>
                            {validationErrors.consent && (
                                <p className={styles.fieldError} role="alert">{validationErrors.consent}</p>
                            )}
                        </section>

                        <div className={styles.submitArea}>
                            <div className={styles.submitStack}>
                                <button
                                    type="submit"
                                    className={styles.submitButton}
                                    disabled={submitting || !consentAccepted}
                                    aria-busy={submitting}
                                >
                                    {submitting ? t('register.submitting') : t('register.submit')}
                                </button>
                                <button
                                    type="submit"
                                    name="payLater"
                                    value="true"
                                    className={styles.submitButtonSecondary}
                                    disabled={submitting || !consentAccepted}
                                    aria-busy={submitting}
                                >
                                    {submitting ? t('register.submitting') : t('register.payLater')}
                                </button>
                                <p className={styles.submitHint}>{t('register.payLaterHint')}</p>
                            </div>
                        </div>
                    </form>
                </div>
            </main>
            <Footer />
        </>
    );
}
