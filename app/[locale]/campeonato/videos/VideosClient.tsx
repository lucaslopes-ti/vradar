'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import VideoUploader from '../_components/VideoUploader';
import styles from './videos.module.css';

interface TeamVideo {
    id: number;
    role: 'captain' | 'starter' | 'reserve';
    full_name: string;
    valorant_nick: string;
    email: string | null;
    video_status: 'missing' | 'pending' | 'approved' | 'rejected' | 'deleted';
    validated_at: string | null;
    rejection_reason: string | null;
    latest_video?: { id: number; status: string; expires_at: string | null } | null;
}

interface TeamState {
    team: {
        id: number;
        name: string;
        tag: string;
        status: string;
        payment_status: string;
        amount_paid_cents: number | null;
    };
    championship: {
        id: number;
        name: string;
        ends_at: string | null;
        inscription_fee_cents: number;
    };
    players: TeamVideo[];
    all_validated: boolean;
}

type RegistrationStatus = 'pending_payment' | 'pending_approval' | 'approved' | 'rejected' | 'disqualified';

interface ApiResponse {
    status?: 'success' | 'error';
    message?: string;
    team?: TeamState['team'];
    championship?: TeamState['championship'];
    players?: TeamVideo[];
    all_validated?: boolean;
}

const STATUS_LABEL: Record<string, { cls: string }> = {
    missing: { cls: 'statusMissing' },
    pending: { cls: 'statusPending' },
    approved: { cls: 'statusApproved' },
    rejected: { cls: 'statusRejected' },
    deleted: { cls: 'statusMissing' },
};

export default function VideosClient({ locale }: { locale: 'pt' | 'en' }) {
    const t = useTranslations('championship.videos');
    const [data, setData] = useState<TeamState | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [uploading, setUploading] = useState<number | null>(null);
    const [progress, setProgress] = useState(0);

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch('/api/championship/team');
            if (res.status === 401) {
                window.location.href = `/${locale}/login?redirect=/${locale}/campeonato/videos`;
                return;
            }
            const json = (await res.json()) as ApiResponse;
            if (!res.ok || json.status === 'error') {
                setError(json.message || t('errors.loadFailed'));
                return;
            }
            if (json.team && json.championship && json.players) {
                setData({
                    team: json.team,
                    championship: json.championship,
                    players: json.players,
                    all_validated: json.all_validated ?? false,
                });
            }
        } catch (err) {
            setError((err as Error).message || t('errors.loadFailed'));
        } finally {
            setLoading(false);
        }
    }, [locale, t]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const sentCount = data?.players.filter(p => p.video_status !== 'missing').length ?? 0;
    const approvedCount = data?.players.filter(p => p.video_status === 'approved').length ?? 0;
    const totalCount = data?.players.length ?? 0;

    // Derive the real registration state from the API. A team is only a confirmed
    // participant when status === 'approved' AND payment_status === 'paid'. We never
    // claim a team is "confirmed" just because all videos happen to be approved.
    const registrationStatus = (data?.team?.status as RegistrationStatus | undefined) ?? null;
    const isConfirmedParticipant =
        registrationStatus === 'approved' && data?.team?.payment_status === 'paid';
    const isPendingRegistration =
        registrationStatus === 'pending_payment' || registrationStatus === 'pending_approval';

    const registrationBannerClass = (() => {
        switch (registrationStatus) {
            case 'approved': return `${styles.registrationBanner} ${styles.registrationApproved}`;
            case 'pending_approval': return `${styles.registrationBanner} ${styles.registrationPendingApproval}`;
            case 'pending_payment': return `${styles.registrationBanner} ${styles.registrationPendingPayment}`;
            case 'rejected': return `${styles.registrationBanner} ${styles.registrationRejected}`;
            case 'disqualified': return `${styles.registrationBanner} ${styles.registrationDisqualified}`;
            default: return styles.registrationBanner;
        }
    })();

    const formatDate = (dateStr: string | null) => {
        if (!dateStr) return '—';
        return new Date(dateStr).toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'en-US', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });
    };

    const formatDeadline = (dateStr: string | null) => {
        if (!dateStr) return '—';
        return new Date(dateStr).toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'en-US', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const handleUploadSuccess = async () => {
        setUploading(null);
        setProgress(0);
        await fetchData();
    };

    const handleUploadClose = () => {
        setUploading(null);
        setProgress(0);
    };

    const selectedPlayer = data?.players.find(p => p.id === uploading) ?? null;

    return (
        <div className={styles.page}>
            <div className={styles.background} aria-hidden="true" />
            <div className={styles.grid} aria-hidden="true" />

            <div className={styles.container}>
                <header className={styles.header}>
                    <span className={styles.badge}>VRadar Cup 2026</span>
                    <h1 className={styles.title}>
                        {t('title')}
                    </h1>
                    <p className={styles.subtitle}>
                        {data
                            ? t('teamSubtitle', { name: data.team.name, tag: data.team.tag })
                            : t('loadingTeam')}
                    </p>

                    {data && (
                        <div className={styles.progressChips} role="status">
                            <span className={styles.progressChip}>
                                {t('counters.sent')}: {sentCount}/{totalCount}
                            </span>
                            <span className={styles.progressChip}>
                                {t('counters.approved')}: {approvedCount}/{totalCount}
                            </span>
                        </div>
                    )}

                    <button
                        type="button"
                        className={styles.refreshButton}
                        onClick={fetchData}
                        disabled={loading}
                    >
                        {loading
                            ? t('refresh.refreshing')
                            : t('refresh.button')}
                    </button>
                </header>

                {error && (
                    <div className={styles.error} role="alert">
                        {error}
                        <button type="button" className={styles.errorRetry} onClick={fetchData}>
                            {t('errors.retry')}
                        </button>
                    </div>
                )}

                {loading && !data ? (
                    <div className={styles.loadingContainer}>
                        <div className={styles.spinner} aria-hidden="true" />
                        <p>{t('loading')}</p>
                    </div>
                ) : data ? (
                    <>
                        {registrationStatus && (
                            <section
                                className={registrationBannerClass}
                                role="status"
                                aria-live="polite"
                            >
                                <h2 className={styles.registrationTitle}>
                                    {t(`registration.${registrationStatus}.title`)}
                                </h2>
                                <p className={styles.registrationText}>
                                    {t(`registration.${registrationStatus}.text`)}
                                </p>
                            </section>
                        )}

                        {data.all_validated ? (
                            <section className={styles.allValidated} role="status">
                                <div className={styles.allValidatedIcon} aria-hidden="true">🎉</div>
                                <h2 className={styles.allValidatedTitle}>
                                    {t('allValidated.title')}
                                </h2>
                                <p className={styles.allValidatedText}>
                                    {isConfirmedParticipant
                                        ? t('allValidated.text')
                                        : t('allValidated.pendingText')}
                                </p>
                            </section>
                        ) : null}

                        <section className={styles.layout} aria-label={t('players.ariaLabel')}>
                            <div className={styles.playerGrid}>
                                {data.players.map(player => {
                                    const statusMeta = STATUS_LABEL[player.video_status] ?? STATUS_LABEL.missing;
                                    const isUploading = uploading === player.id;
                                    return (
                                        <article key={player.id} className={styles.playerCard}>
                                            <div className={styles.playerHeader}>
                                                <div className={styles.playerInfo}>
                                                    <h3 className={styles.playerName}>{player.full_name}</h3>
                                                    <p className={styles.playerMeta}>
                                                        {t(`roles.${player.role}`)}
                                                        {player.valorant_nick ? ` · ${player.valorant_nick}` : ''}
                                                    </p>
                                                    {player.email && <p className={styles.playerEmail}>{player.email}</p>}
                                                </div>
                                                <span className={`${styles.statusBadge} ${styles[statusMeta.cls]}`}>
                                                    {t(`status.${player.video_status}`)}
                                                </span>
                                            </div>

                                            <div className={styles.playerBody}>
                                                {player.video_status === 'approved' && (
                                                    <div className={styles.approvedBox}>
                                                        <span className={styles.approvedCheck} aria-hidden="true">✓</span>
                                                        <p className={styles.approvedText}>
                                                            {t('approved.text', { date: formatDate(player.validated_at) })}
                                                        </p>
                                                    </div>
                                                )}

                                                {player.video_status === 'rejected' && (
                                                    <div className={styles.rejectedBox} role="alert">
                                                        <p className={styles.rejectedTitle}>
                                                            {t('rejected.title')}
                                                        </p>
                                                        <p className={styles.rejectedReason}>
                                                            {player.rejection_reason || t('rejected.noReason')}
                                                        </p>
                                                    </div>
                                                )}

                                                {player.video_status === 'pending' && (
                                                    <div className={styles.pendingBox}>
                                                        <p className={styles.pendingText}>
                                                            {t('pending.text')}
                                                        </p>
                                                    </div>
                                                )}

                                                {isPendingRegistration && player.video_status === 'missing' && (
                                                    <p className={styles.uploadHint}>
                                                        {t('registration.pendingHint')}
                                                    </p>
                                                )}

                                                {isUploading && (
                                                    <div className={styles.progressWrap} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                                                        <div className={styles.progressTrack}>
                                                            <div className={styles.progressFill} style={{ width: `${progress}%` }} />
                                                        </div>
                                                        <span className={styles.progressLabel}>{progress}%</span>
                                                    </div>
                                                )}

                                                <button
                                                    type="button"
                                                    className={styles.uploadButton}
                                                    onClick={() => { setProgress(0); setUploading(player.id); }}
                                                    disabled={uploading !== null && !isUploading}
                                                >
                                                    {player.video_status === 'approved'
                                                        ? t('upload.replace')
                                                        : t('upload.send')}
                                                </button>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>

                            <aside className={styles.sidebar} aria-label={t('sidebar.ariaLabel')}>
                                <div className={styles.infoCard}>
                                    <h3 className={styles.infoTitle}>⏰ {t('deadline.title')}</h3>
                                    <p className={styles.infoText}>
                                        {t('deadline.sendBy', { date: formatDeadline(data.championship.ends_at) })}
                                    </p>
                                </div>
                                <div className={styles.infoCard}>
                                    <h3 className={styles.infoTitle}>🔒 {t('privacy.title')}</h3>
                                    <p className={styles.infoText}>
                                        {t('privacy.text')}
                                    </p>
                                    <Link href={`/${locale}/privacidade`} target="_blank" rel="noopener noreferrer" className={styles.infoLink}>
                                        {t('privacy.link')}
                                    </Link>
                                </div>
                            </aside>
                        </section>
                    </>
                ) : null}
            </div>

            {data && selectedPlayer && (
                <VideoUploader
                    teamId={data.team.id}
                    championshipId={data.championship.id}
                    playerId={selectedPlayer.id}
                    playerName={selectedPlayer.full_name}
                    locale={locale}
                    onSuccess={handleUploadSuccess}
                    onClose={handleUploadClose}
                    onProgress={setProgress}
                />
            )}
        </div>
    );
}
