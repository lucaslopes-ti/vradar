'use client';

import { useState, useEffect, useCallback, Fragment } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import styles from './admin-campeonato.module.css';

interface Player {
    id: number;
    full_name: string;
    valorant_nick: string;
    riot_id: string;
    rank: string;
    role: 'captain' | 'starter' | 'reserve';
    email: string | null;
}

interface Team {
    id: number;
    name: string;
    tag: string;
    logo_url: string | null;
    contact_email: string | null;
    status: 'pending_payment' | 'pending_approval' | 'approved' | 'rejected' | 'disqualified';
    payment_status: 'pending' | 'paid';
    created_at: string;
    captain: {
        name: string;
        riot_id: string;
        rank: string;
        email: string | null;
    } | null;
    players: Player[];
}

interface ApiResponse {
    status?: 'error';
    message?: string;
    teams?: Team[];
}

interface VideoQueueItem {
    id: number;
    team_id: number;
    team_name: string;
    team_tag: string;
    player_name: string;
    player_email: string | null;
    uploaded_at: string;
    expires_at: string;
    stream_url: string;
    size_bytes: number;
    duration_seconds: number | null;
}

interface AdminVideosResponse {
    status?: 'error' | 'success';
    message?: string;
    videos?: Array<{
        video_id: number;
        status: string;
        player: { id: number; full_name: string; valorant_nick: string; role: string; email: string | null };
        team: { id: number; name: string; tag: string };
        size_bytes: number;
        duration_seconds: number | null;
        created_at: string;
        expires_at: string;
        rejection_reason: string | null;
        stream_url: string;
    }>;
}

type StatusFilter = 'all' | Team['status'];
type PaymentFilter = 'all' | 'paid' | 'pending';
type RosterFilter = 'all' | 'complete' | 'incomplete';

const ROSTER_REQUIRED_STARTERS = 4;
const ROSTER_REQUIRED_CAPTAINS = 1;

export default function AdminChampionshipPage() {
    const t = useTranslations('adminChampionship');
    const championshipT = useTranslations('championship');
    const locale = useLocale();
    const router = useRouter();
    const [teams, setTeams] = useState<Team[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState<StatusFilter>('all');
    const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');
    const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all');
    const [search, setSearch] = useState('');
    const [actionLoading, setActionLoading] = useState<number | null>(null);
    const [expandedTeam, setExpandedTeam] = useState<number | null>(null);

    const [showVideoQueue, setShowVideoQueue] = useState(false);
    const [videos, setVideos] = useState<VideoQueueItem[]>([]);
    const [videosLoading, setVideosLoading] = useState(false);
    const [pendingVideoCount, setPendingVideoCount] = useState(0);
    const [selectedVideo, setSelectedVideo] = useState<VideoQueueItem | null>(null);

    // Approved video counts per team (team_id -> approved count), built from the
    // admin videos API since the teams API does not expose per-player video_status.
    const [approvedVideoCounts, setApprovedVideoCounts] = useState<Record<number, number>>({});
    // Pending video counts per team (team_id -> pending count).
    const [pendingVideoCounts, setPendingVideoCounts] = useState<Record<number, number>>({});

    const fetchVideosByStatus = useCallback(async (status: 'pending' | 'approved') => {
        const res = await fetch(`/api/admin/championship/videos?status=${status}&limit=100&offset=0`);
        if (res.status === 401 || res.status === 403) {
            router.push(`/${locale}/admin/login`);
            return null;
        }
        const data = (await res.json()) as AdminVideosResponse;
        if (!res.ok || data.status === 'error') {
            return null;
        }
        return data.videos || [];
    }, [locale, router]);

    const fetchVideos = useCallback(async () => {
        setVideosLoading(true);
        try {
            const pending = await fetchVideosByStatus('pending');
            if (pending === null) return;
            const items: VideoQueueItem[] = pending.map(v => ({
                id: v.video_id,
                team_id: v.team.id,
                team_name: v.team.name,
                team_tag: v.team.tag,
                player_name: v.player.full_name,
                player_email: v.player.email,
                uploaded_at: v.created_at,
                expires_at: v.expires_at,
                stream_url: v.stream_url,
                size_bytes: v.size_bytes,
                duration_seconds: v.duration_seconds,
            }));
            setVideos(items);
            setPendingVideoCount(items.length);
            const pendingMap: Record<number, number> = {};
            for (const v of pending) {
                pendingMap[v.team.id] = (pendingMap[v.team.id] || 0) + 1;
            }
            setPendingVideoCounts(pendingMap);
        } catch {
            // Keep existing state on transient failures
        } finally {
            setVideosLoading(false);
        }
    }, [fetchVideosByStatus]);

    const fetchApprovedVideoCounts = useCallback(async () => {
        try {
            const approved = await fetchVideosByStatus('approved');
            if (approved === null) return;
            const map: Record<number, number> = {};
            for (const v of approved) {
                map[v.team.id] = (map[v.team.id] || 0) + 1;
            }
            setApprovedVideoCounts(map);
        } catch {
            // Keep existing state on transient failures
        }
    }, [fetchVideosByStatus]);

    const handleVideoDecision = async (videoId: number, action: 'approve' | 'reject') => {
        let reason: string | undefined;
        if (action === 'reject') {
            const input = window.prompt(t('rejectPrompt'));
            if (input === null) return;
            reason = input.trim();
            if (!reason) {
                setError(t('rejectPrompt'));
                return;
            }
        }
        try {
            const res = await fetch(`/api/admin/championship/videos/${videoId}/decision`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action, reason }),
            });
            const data = (await res.json()) as ApiResponse;
            if (!res.ok || data.status === 'error') {
                setError(data.message || t('rejectPrompt'));
                return;
            }
            setSelectedVideo(null);
            await Promise.all([fetchVideos(), fetchTeams(), fetchApprovedVideoCounts()]);
        } catch (err) {
            setError((err as Error).message || t('rejectPrompt'));
        }
    };

    const fetchTeams = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch('/api/admin/championship/teams');
            if (res.status === 401 || res.status === 403) {
                router.push(`/${locale}/admin/login`);
                return;
            }
            const data = (await res.json()) as ApiResponse;
            if (!res.ok || data.status === 'error') {
                setError(data.message || t('noTeams'));
                return;
            }
            setTeams(data.teams || []);
        } catch (err) {
            setError((err as Error).message || t('noTeams'));
        } finally {
            setLoading(false);
        }
    }, [locale, router, t]);

    useEffect(() => {
        fetchTeams();
        fetchVideos();
        fetchApprovedVideoCounts();
    }, [fetchTeams, fetchVideos, fetchApprovedVideoCounts]);

    const handleDecision = async (teamId: number, action: 'approve' | 'reject' | 'disqualify') => {
        let reason: string | undefined;
        if (action === 'reject') {
            const input = window.prompt(t('rejectPrompt'));
            if (input === null) return;
            reason = input.trim();
        }
        setActionLoading(teamId);
        try {
            const res = await fetch(`/api/admin/championship/teams/${teamId}/decision`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action, reason }),
            });
            const data = (await res.json()) as ApiResponse;
            if (!res.ok || data.status === 'error') {
                setError(data.message || t('noTeams'));
                return;
            }
            await fetchTeams();
        } catch (err) {
            setError((err as Error).message || t('noTeams'));
        } finally {
            setActionLoading(null);
        }
    };

    const openVideoModal = (video: VideoQueueItem) => {
        setSelectedVideo(video);
    };

    const closeVideoModal = () => {
        setSelectedVideo(null);
    };

    // ── Roster helpers ──
    const getRosterStats = (team: Team) => {
        const players = team.players || [];
        const captainCount = players.filter(p => p.role === 'captain').length;
        const starterCount = players.filter(p => p.role === 'starter').length;
        const missingEmails = players.filter(p => !p.email).length;
        const approvedVideos = approvedVideoCounts[team.id] || 0;
        const pendingVideos = pendingVideoCounts[team.id] || 0;
        const isComplete =
            captainCount === ROSTER_REQUIRED_CAPTAINS &&
            starterCount >= ROSTER_REQUIRED_STARTERS &&
            players.length >= 5 &&
            missingEmails === 0;
        return {
            playerCount: players.length,
            captainCount,
            starterCount,
            missingEmails,
            approvedVideos,
            pendingVideos,
            isComplete,
        };
    };

    const matchesSearch = (team: Team, query: string) => {
        if (!query) return true;
        const q = query.toLowerCase().trim();
        if (!q) return true;
        if (team.name.toLowerCase().includes(q)) return true;
        if (team.tag.toLowerCase().includes(q)) return true;
        if (team.contact_email && team.contact_email.toLowerCase().includes(q)) return true;
        if (team.captain?.name && team.captain.name.toLowerCase().includes(q)) return true;
        if (team.captain?.email && team.captain.email.toLowerCase().includes(q)) return true;
        if (team.players.some(p =>
            p.full_name.toLowerCase().includes(q) ||
            (p.email && p.email.toLowerCase().includes(q)) ||
            p.riot_id.toLowerCase().includes(q) ||
            p.valorant_nick.toLowerCase().includes(q)
        )) return true;
        return false;
    };

    // Apply all filters client-side. The admin teams API does not expose query
    // params for search/payment/roster, so we keep the full dataset loaded and
    // keep these filters synchronized with the criteria below.
    const filteredTeams = teams.filter(team => {
        if (filter !== 'all' && team.status !== filter) return false;
        if (paymentFilter !== 'all' && team.payment_status !== paymentFilter) return false;
        if (rosterFilter !== 'all') {
            const stats = getRosterStats(team);
            if (rosterFilter === 'complete' && !stats.isComplete) return false;
            if (rosterFilter === 'incomplete' && stats.isComplete) return false;
        }
        if (!matchesSearch(team, search)) return false;
        return true;
    });

    const statusFilters: StatusFilter[] = ['all', 'pending_payment', 'pending_approval', 'approved', 'rejected', 'disqualified'];
    const paymentFilters: PaymentFilter[] = ['all', 'paid', 'pending'];
    const rosterFilters: RosterFilter[] = ['all', 'complete', 'incomplete'];

    const hasActiveFilters =
        filter !== 'all' || paymentFilter !== 'all' || rosterFilter !== 'all' || search.trim() !== '';

    const clearFilters = () => {
        setFilter('all');
        setPaymentFilter('all');
        setRosterFilter('all');
        setSearch('');
    };

    // Summary counters (computed over the full dataset, not the filtered view).
    const summary = {
        total: teams.length,
        approved: teams.filter(t => t.status === 'approved').length,
        pending: teams.filter(t => t.status === 'pending_payment' || t.status === 'pending_approval').length,
        rejectedDisqualified: teams.filter(t => t.status === 'rejected' || t.status === 'disqualified').length,
    };

    const statusClass = (status: Team['status']) => {
        switch (status) {
            case 'approved': return styles.statusApproved;
            case 'pending_payment': return styles.statusPendingPayment;
            case 'pending_approval': return styles.statusPendingApproval;
            case 'rejected': return styles.statusRejected;
            case 'disqualified': return styles.statusDisqualified;
            default: return '';
        }
    };

    const formatDate = (dateStr: string) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'en-US', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    return (
        <div className={styles.adminContainer}>
            <header className={styles.adminHeader}>
                <div className={styles.headerLeft}>
                    <Link href={`/${locale}`} className={styles.logoLink}>
                        <Image
                            src="/images/logo-vradar.png"
                            alt="VRadar"
                            width={36}
                            height={36}
                            className={styles.logo}
                        />
                    </Link>
                    <h1 className={styles.title}>{t('title')}</h1>
                </div>
                <Link href={`/${locale}/admin`} className={styles.backButton}>
                    Admin
                </Link>
            </header>

            <div className={styles.content}>
                <p className={styles.subtitle}>{t('subtitle')}</p>

                {/* Summary counters */}
                <div className={styles.summary}>
                    <div className={`${styles.summaryCard} ${styles.summaryTotal}`}>
                        <span className={styles.summaryValue}>{summary.total}</span>
                        <span className={styles.summaryLabel}>{t('summary.total')}</span>
                    </div>
                    <div className={`${styles.summaryCard} ${styles.summaryApproved}`}>
                        <span className={styles.summaryValue}>{summary.approved}</span>
                        <span className={styles.summaryLabel}>{t('summary.approved')}</span>
                    </div>
                    <div className={`${styles.summaryCard} ${styles.summaryPending}`}>
                        <span className={styles.summaryValue}>{summary.pending}</span>
                        <span className={styles.summaryLabel}>{t('summary.pending')}</span>
                    </div>
                    <div className={`${styles.summaryCard} ${styles.summaryRejected}`}>
                        <span className={styles.summaryValue}>{summary.rejectedDisqualified}</span>
                        <span className={styles.summaryLabel}>{t('summary.rejectedDisqualified')}</span>
                    </div>
                </div>

                {/* Search + filters */}
                <div className={styles.toolbar}>
                    <div className={styles.searchWrap}>
                        <span className={styles.searchIcon} aria-hidden="true">🔍</span>
                        <input
                            type="search"
                            className={styles.searchInput}
                            placeholder={t('search.placeholder')}
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            aria-label={t('search.placeholder')}
                        />
                        {search && (
                            <button
                                type="button"
                                className={styles.searchClear}
                                onClick={() => setSearch('')}
                                aria-label={t('search.clear')}
                            >
                                ✕
                            </button>
                        )}
                    </div>
                    {hasActiveFilters && (
                        <button type="button" className={styles.clearButton} onClick={clearFilters}>
                            {t('search.clear')}
                        </button>
                    )}
                </div>

                <div className={styles.filterGroup}>
                    <span className={styles.filterLabel}>{t('filters.statusLabel')}</span>
                    <div className={styles.filters}>
                        {statusFilters.map(status => (
                            <button
                                key={status}
                                type="button"
                                onClick={() => setFilter(status)}
                                className={`${styles.filterChip} ${filter === status ? styles.filterChipActive : ''}`}
                                aria-pressed={filter === status}
                            >
                                {status === 'all'
                                    ? t('filters.all')
                                    : t(`statuses.${status}`)}
                                <span className={styles.filterCount}>
                                    {status === 'all'
                                        ? teams.length
                                        : teams.filter(tm => tm.status === status).length}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className={styles.filterGroup}>
                    <span className={styles.filterLabel}>{t('filters.paymentLabel')}</span>
                    <div className={styles.filters}>
                        {paymentFilters.map(p => (
                            <button
                                key={p}
                                type="button"
                                onClick={() => setPaymentFilter(p)}
                                className={`${styles.filterChip} ${paymentFilter === p ? styles.filterChipActive : ''}`}
                                aria-pressed={paymentFilter === p}
                            >
                                {p === 'all' ? t('filters.payment.all') : t(`filters.payment.${p}`)}
                                <span className={styles.filterCount}>
                                    {p === 'all'
                                        ? teams.length
                                        : teams.filter(tm => tm.payment_status === p).length}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className={styles.filterGroup}>
                    <span className={styles.filterLabel}>{t('filters.rosterLabel')}</span>
                    <div className={styles.filters}>
                        {rosterFilters.map(r => (
                            <button
                                key={r}
                                type="button"
                                onClick={() => setRosterFilter(r)}
                                className={`${styles.filterChip} ${rosterFilter === r ? styles.filterChipActive : ''}`}
                                aria-pressed={rosterFilter === r}
                            >
                                {t(`filters.roster.${r}`)}
                                <span className={styles.filterCount}>
                                    {r === 'all'
                                        ? teams.length
                                        : teams.filter(tm => {
                                            const stats = getRosterStats(tm);
                                            if (r === 'complete') return stats.isComplete;
                                            return !stats.isComplete;
                                        }).length}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                {error && (
                    <div className={styles.error} role="alert">
                        {error}
                    </div>
                )}

                <section className={styles.videoQueueSection} aria-labelledby="video-queue-title">
                    <button
                        type="button"
                        id="video-queue-title"
                        className={styles.videoQueueToggle}
                        onClick={() => setShowVideoQueue(!showVideoQueue)}
                        aria-expanded={showVideoQueue}
                        aria-controls="video-queue-panel"
                    >
                        🎥 {t('videoQueue.title')}
                        <span className={styles.videoQueueBadge}>{pendingVideoCount}</span>
                    </button>
                    {showVideoQueue && (
                        <div className={styles.videoQueuePanel} id="video-queue-panel">
                            {videosLoading ? (
                                <p className={styles.videoQueueEmpty}>{t('videoQueue.loading')}</p>
                            ) : videos.length === 0 ? (
                                <p className={styles.videoQueueEmpty}>{t('videoQueue.empty')}</p>
                            ) : (
                                videos.map(v => (
                                    <div key={v.id} className={styles.videoQueueItem}>
                                        <div className={styles.videoQueueInfo}>
                                            <strong>{v.team_name}</strong> <span>({v.team_tag})</span>
                                            <br />
                                            <span>{v.player_name}</span>
                                            {v.player_email && <span className={styles.videoQueueEmail}>{v.player_email}</span>}
                                            <br />
                                            <small>{v.uploaded_at ? formatDate(v.uploaded_at) : '—'} · {v.expires_at ? formatDate(v.expires_at) : '—'}</small>
                                        </div>
                                        <div className={styles.videoQueueActions}>
                                            <button onClick={() => openVideoModal(v)} className={styles.videoQueueWatch}>
                                                {t('videoQueue.watch')}
                                            </button>
                                            <button onClick={() => handleVideoDecision(v.id, 'approve')} className={styles.videoQueueApprove}>
                                                {t('videoQueue.approve')}
                                            </button>
                                            <button onClick={() => handleVideoDecision(v.id, 'reject')} className={styles.videoQueueReject}>
                                                {t('videoQueue.reject')}
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </section>

                <div className={styles.tableWrapper}>
                    {loading ? (
                        <div className={styles.loadingContainer}>
                            <div className={styles.spinner} aria-hidden="true" />
                            <p>{championshipT('register.submitting')}</p>
                        </div>
                    ) : filteredTeams.length === 0 ? (
                        <div className={styles.emptyState}>
                            <p>{hasActiveFilters ? t('search.noResults') : t('noTeams')}</p>
                        </div>
                    ) : (
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>{t('columns.team')}</th>
                                    <th>{t('columns.captain')}</th>
                                    <th>{t('columns.status')}</th>
                                    <th>{t('columns.payment')}</th>
                                    <th>{t('columns.roster')}</th>
                                    <th>{t('columns.created')}</th>
                                    <th>{t('columns.actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredTeams.map(team => {
                                    const stats = getRosterStats(team);
                                    const awaitingPayment = team.status === 'pending_payment';
                                    return (
                                    <Fragment key={team.id}>
                                        <tr className={styles.tableRow}>
                                            <td>
                                                <div className={styles.teamCell}>
                                                    {team.logo_url ? (
                                                        <Image
                                                            src={team.logo_url}
                                                            alt={team.name}
                                                            width={40}
                                                            height={40}
                                                            className={styles.teamLogo}
                                                            unoptimized
                                                        />
                                                    ) : (
                                                        <div className={styles.teamLogoFallback}>
                                                            {team.tag.slice(0, 2).toUpperCase()}
                                                        </div>
                                                    )}
                                                    <div className={styles.teamNameBlock}>
                                                        <span className={styles.teamName}>{team.name}</span>
                                                        <span className={styles.teamTag}>{team.tag}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <div className={styles.captainCell}>
                                                    <span className={styles.captainName}>{team.captain?.name || '—'}</span>
                                                    <span className={styles.captainId}>{team.captain?.riot_id || '—'}</span>
                                                </div>
                                            </td>
                                            <td>
                                                <span className={`${styles.statusBadge} ${statusClass(team.status)}`}>
                                                    {t(`statuses.${team.status}`)}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`${styles.paymentBadge} ${team.payment_status === 'paid' ? styles.paymentPaid : styles.paymentPending}`}>
                                                    {team.payment_status === 'paid'
                                                        ? t('filters.payment.paid')
                                                        : t('filters.payment.pending')}
                                                </span>
                                            </td>
                                            <td>
                                                <div className={styles.rosterCell}>
                                                    <span className={styles.rosterPlayers} title={t('roster.players', { count: stats.playerCount })}>
                                                        {t('roster.players', { count: stats.playerCount })}
                                                    </span>
                                                    {stats.missingEmails > 0 && (
                                                        <span className={styles.rosterMissing} title={t('roster.missingEmails', { count: stats.missingEmails })}>
                                                            {t('roster.missingEmails', { count: stats.missingEmails })}
                                                        </span>
                                                    )}
                                                    {stats.missingEmails === 0 && stats.playerCount > 0 && (
                                                        <span className={styles.rosterOk}>{t('roster.noMissingEmails')}</span>
                                                    )}
                                                    <span className={styles.rosterVideos} title={t('roster.approvedVideos', { approved: stats.approvedVideos, total: stats.playerCount })}>
                                                        {t('roster.approvedVideos', { approved: stats.approvedVideos, total: stats.playerCount })}
                                                    </span>
                                                    {stats.pendingVideos > 0 && (
                                                        <span className={styles.rosterPending}>{t('roster.pendingVideos', { count: stats.pendingVideos })}</span>
                                                    )}
                                                    <span className={`${styles.rosterBadge} ${stats.isComplete ? styles.rosterBadgeOk : styles.rosterBadgeWarn}`}>
                                                        {stats.isComplete ? t('roster.complete') : t('roster.incomplete')}
                                                    </span>
                                                </div>
                                            </td>
                                            <td>
                                                <span className={styles.date}>{formatDate(team.created_at)}</span>
                                            </td>
                                            <td>
                                                <div className={styles.actions}>
                                                    {awaitingPayment ? (
                                                        <span className={styles.awaitingPaymentBox} title={t('awaitingPaymentHint')}>
                                                            <span className={styles.awaitingPaymentText}>{t('awaitingPayment')}</span>
                                                            <span className={styles.awaitingPaymentHint}>{t('awaitingPaymentHint')}</span>
                                                        </span>
                                                    ) : (
                                                        <>
                                                            {team.status === 'pending_approval' && (
                                                                <button
                                                                    type="button"
                                                                    className={`${styles.actionButton} ${styles.approveButton}`}
                                                                    onClick={() => handleDecision(team.id, 'approve')}
                                                                    disabled={actionLoading === team.id}
                                                                >
                                                                    {t('actions.approve')}
                                                                </button>
                                                            )}
                                                            {(team.status === 'pending_approval' || team.status === 'approved') && (
                                                                <button
                                                                    type="button"
                                                                    className={`${styles.actionButton} ${styles.rejectButton}`}
                                                                    onClick={() => handleDecision(team.id, 'reject')}
                                                                    disabled={actionLoading === team.id}
                                                                >
                                                                    {t('actions.reject')}
                                                                </button>
                                                            )}
                                                            {team.status === 'approved' && (
                                                                <button
                                                                    type="button"
                                                                    className={`${styles.actionButton} ${styles.disqualifyButton}`}
                                                                    onClick={() => handleDecision(team.id, 'disqualify')}
                                                                    disabled={actionLoading === team.id}
                                                                >
                                                                    {t('actions.disqualify')}
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                className={`${styles.actionButton} ${styles.viewButton}`}
                                                                onClick={() => setExpandedTeam(expandedTeam === team.id ? null : team.id)}
                                                                aria-expanded={expandedTeam === team.id}
                                                            >
                                                                {t('actions.view')}
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                        {expandedTeam === team.id && (
                                            <tr className={styles.rosterRow}>
                                                <td colSpan={7}>
                                                    <div className={styles.rosterPanel}>
                                                        <h3 className={styles.rosterTitle}>{t('columns.roster')}</h3>
                                                        <div className={styles.playersList}>
                                                            {team.players.map(player => (
                                                                <div key={player.id} className={styles.playerItem}>
                                                                    <span className={styles.playerRole}>{championshipT(`register.roles.${player.role}`)}</span>
                                                                    <span className={styles.playerName}>{player.full_name}</span>
                                                                    <span className={styles.playerNick}>{player.valorant_nick}</span>
                                                                    <span className={styles.playerRiot}>{player.riot_id}</span>
                                                                    <span className={styles.playerEmail}>{player.email || '—'}</span>
                                                                    <span className={styles.playerRank}>{player.rank}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {selectedVideo && (
                <div className={styles.videoModal} role="dialog" aria-modal="true" aria-label={t('videoQueue.modalLabel')} onClick={closeVideoModal}>
                    <div className={styles.videoModalContent} onClick={e => e.stopPropagation()}>
                        <button
                            type="button"
                            className={styles.videoModalClose}
                            onClick={closeVideoModal}
                            aria-label={t('videoQueue.close')}
                        >
                            ✕
                        </button>
                        <h3 className={styles.videoModalTitle}>
                            {selectedVideo.team_name} ({selectedVideo.team_tag}) — {selectedVideo.player_name}
                        </h3>
                        <video
                            src={selectedVideo.stream_url}
                            controls
                            autoPlay
                            className={styles.videoModalVideo}
                        />
                        <div className={styles.videoModalActions}>
                            <button onClick={() => handleVideoDecision(selectedVideo.id, 'approve')} className={styles.videoQueueApprove}>
                                {t('videoQueue.approve')}
                            </button>
                            <button onClick={() => handleVideoDecision(selectedVideo.id, 'reject')} className={styles.videoQueueReject}>
                                {t('videoQueue.reject')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}