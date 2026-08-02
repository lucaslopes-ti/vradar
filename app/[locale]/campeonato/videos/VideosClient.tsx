'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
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

interface ApiResponse {
    status?: 'success' | 'error';
    message?: string;
    team?: TeamState['team'];
    championship?: TeamState['championship'];
    players?: TeamVideo[];
    all_validated?: boolean;
}

const STATUS_LABEL: Record<string, { label: Record<'pt' | 'en', string>; cls: string }> = {
    missing: { label: { pt: 'Aguardando vídeo', en: 'Awaiting video' }, cls: 'statusMissing' },
    pending: { label: { pt: 'Em revisão', en: 'In review' }, cls: 'statusPending' },
    approved: { label: { pt: 'Aprovado', en: 'Approved' }, cls: 'statusApproved' },
    rejected: { label: { pt: 'Rejeitado', en: 'Rejected' }, cls: 'statusRejected' },
    deleted: { label: { pt: 'Removido', en: 'Deleted' }, cls: 'statusMissing' },
};

const ROLE_LABEL: Record<string, Record<'pt' | 'en', string>> = {
    captain: { pt: 'Capitão', en: 'Captain' },
    starter: { pt: 'Titular', en: 'Starter' },
    reserve: { pt: 'Reserva', en: 'Reserve' },
};

export default function VideosClient({ locale }: { locale: 'pt' | 'en' }) {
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
                setError(json.message || (locale === 'pt' ? 'Erro ao carregar os dados do time' : 'Failed to load team data'));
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
            setError((err as Error).message || (locale === 'pt' ? 'Erro ao carregar os dados do time' : 'Failed to load team data'));
        } finally {
            setLoading(false);
        }
    }, [locale]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const sentCount = data?.players.filter(p => p.video_status !== 'missing').length ?? 0;
    const approvedCount = data?.players.filter(p => p.video_status === 'approved').length ?? 0;
    const totalCount = data?.players.length ?? 0;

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
                        {locale === 'pt' ? 'Vídeos em Libras' : 'Libras Videos'}
                    </h1>
                    <p className={styles.subtitle}>
                        {data
                            ? (locale === 'pt'
                                ? `Time ${data.team.name} (${data.team.tag})`
                                : `Team ${data.team.name} (${data.team.tag})`)
                            : (locale === 'pt' ? 'Carregando seu time...' : 'Loading your team...')}
                    </p>

                    {data && (
                        <div className={styles.progressChips} role="status">
                            <span className={styles.progressChip}>
                                {locale === 'pt' ? 'Enviados' : 'Sent'}: {sentCount}/{totalCount}
                            </span>
                            <span className={styles.progressChip}>
                                {locale === 'pt' ? 'Aprovados' : 'Approved'}: {approvedCount}/{totalCount}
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
                            ? (locale === 'pt' ? 'Atualizando...' : 'Refreshing...')
                            : (locale === 'pt' ? '↻ Atualizar' : '↻ Refresh')}
                    </button>
                </header>

                {error && (
                    <div className={styles.error} role="alert">
                        {error}
                        <button type="button" className={styles.errorRetry} onClick={fetchData}>
                            {locale === 'pt' ? 'Tentar novamente' : 'Try again'}
                        </button>
                    </div>
                )}

                {loading && !data ? (
                    <div className={styles.loadingContainer}>
                        <div className={styles.spinner} aria-hidden="true" />
                        <p>{locale === 'pt' ? 'Carregando...' : 'Loading...'}</p>
                    </div>
                ) : data ? (
                    <>
                        {data.all_validated ? (
                            <section className={styles.allValidated} role="status">
                                <div className={styles.allValidatedIcon} aria-hidden="true">🎉</div>
                                <h2 className={styles.allValidatedTitle}>
                                    {locale === 'pt' ? 'Todos os vídeos aprovados!' : 'All videos approved!'}
                                </h2>
                                <p className={styles.allValidatedText}>
                                    {locale === 'pt'
                                        ? 'Seu time está confirmado para a copa.'
                                        : 'Your team is confirmed for the cup.'}
                                </p>
                            </section>
                        ) : null}

                        <section className={styles.layout} aria-label={locale === 'pt' ? 'Jogadores' : 'Players'}>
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
                                                        {ROLE_LABEL[player.role]?.[locale] ?? player.role}
                                                        {player.valorant_nick ? ` · ${player.valorant_nick}` : ''}
                                                    </p>
                                                    {player.email && <p className={styles.playerEmail}>{player.email}</p>}
                                                </div>
                                                <span className={`${styles.statusBadge} ${styles[statusMeta.cls]}`}>
                                                    {statusMeta.label[locale]}
                                                </span>
                                            </div>

                                            <div className={styles.playerBody}>
                                                {player.video_status === 'approved' && (
                                                    <div className={styles.approvedBox}>
                                                        <span className={styles.approvedCheck} aria-hidden="true">✓</span>
                                                        <p className={styles.approvedText}>
                                                            {locale === 'pt'
                                                                ? `Vídeo aprovado em ${formatDate(player.validated_at)}`
                                                                : `Video approved on ${formatDate(player.validated_at)}`}
                                                        </p>
                                                    </div>
                                                )}

                                                {player.video_status === 'rejected' && (
                                                    <div className={styles.rejectedBox} role="alert">
                                                        <p className={styles.rejectedTitle}>
                                                            {locale === 'pt' ? 'Vídeo rejeitado' : 'Video rejected'}
                                                        </p>
                                                        <p className={styles.rejectedReason}>
                                                            {player.rejection_reason || (locale === 'pt' ? 'Sem motivo informado.' : 'No reason provided.')}
                                                        </p>
                                                    </div>
                                                )}

                                                {player.video_status === 'pending' && (
                                                    <div className={styles.pendingBox}>
                                                        <p className={styles.pendingText}>
                                                            {locale === 'pt'
                                                                ? 'Vídeo enviado, aguardando revisão da equipe (até 48h).'
                                                                : 'Video sent, awaiting team review (up to 48h).'}
                                                        </p>
                                                    </div>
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
                                                        ? (locale === 'pt' ? 'Substituir vídeo' : 'Replace video')
                                                        : (locale === 'pt' ? 'Enviar vídeo' : 'Send video')}
                                                </button>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>

                            <aside className={styles.sidebar} aria-label="Informações">
                                <div className={styles.infoCard}>
                                    <h3 className={styles.infoTitle}>⏰ {locale === 'pt' ? 'Prazo' : 'Deadline'}</h3>
                                    <p className={styles.infoText}>
                                        {locale === 'pt' ? 'Envie todos os vídeos até' : 'Send all videos by'}:{' '}
                                        <strong>{formatDeadline(data.championship.ends_at)}</strong>
                                    </p>
                                </div>
                                <div className={styles.infoCard}>
                                    <h3 className={styles.infoTitle}>🔒 {locale === 'pt' ? 'Privacidade' : 'Privacy'}</h3>
                                    <p className={styles.infoText}>
                                        {locale === 'pt'
                                            ? 'Seus vídeos são armazenados de forma criptografada e excluídos automaticamente em até 7 dias após o encerramento do campeonato, conforme a LGPD.'
                                            : 'Your videos are stored encrypted and automatically deleted within 7 days after the tournament ends, per LGPD.'}
                                    </p>
                                    <Link href={`/${locale}/privacidade`} target="_blank" rel="noopener noreferrer" className={styles.infoLink}>
                                        {locale === 'pt' ? 'Ver política de privacidade' : 'View privacy policy'}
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
