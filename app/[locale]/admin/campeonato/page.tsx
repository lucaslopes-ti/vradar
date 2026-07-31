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
    status: 'pending_payment' | 'pending_approval' | 'approved' | 'rejected' | 'disqualified';
    payment_status: 'pending' | 'paid';
    created_at: string;
    captain: {
        name: string;
        riot_id: string;
        rank: string;
    };
    players: Player[];
}

interface ApiResponse {
    status?: 'error';
    message?: string;
    teams?: Team[];
}

type StatusFilter = 'all' | Team['status'];

export default function AdminChampionshipPage() {
    const t = useTranslations('adminChampionship');
    const championshipT = useTranslations('championship');
    const locale = useLocale();
    const router = useRouter();
    const [teams, setTeams] = useState<Team[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState<StatusFilter>('all');
    const [actionLoading, setActionLoading] = useState<number | null>(null);
    const [expandedTeam, setExpandedTeam] = useState<number | null>(null);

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
                setError(data.message || 'Erro ao carregar times');
                return;
            }
            setTeams(data.teams || []);
        } catch (err) {
            setError((err as Error).message || 'Erro ao carregar times');
        } finally {
            setLoading(false);
        }
    }, [locale, router]);

    useEffect(() => {
        fetchTeams();
    }, [fetchTeams]);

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
                setError(data.message || 'Erro ao processar ação');
                return;
            }
            await fetchTeams();
        } catch (err) {
            setError((err as Error).message || 'Erro ao processar ação');
        } finally {
            setActionLoading(null);
        }
    };

    const filteredTeams = filter === 'all'
        ? teams
        : teams.filter(team => team.status === filter);

    const statusFilters: StatusFilter[] = ['all', 'pending_payment', 'pending_approval', 'approved', 'rejected', 'disqualified'];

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
                                ? (locale === 'pt' ? 'Todos' : 'All')
                                : t(`statuses.${status}`)}
                            {status !== 'all' && (
                                <span className={styles.filterCount}>
                                    {teams.filter(t => t.status === status).length}
                                </span>
                            )}
                        </button>
                    ))}
                </div>

                {error && (
                    <div className={styles.error} role="alert">
                        {error}
                    </div>
                )}

                <div className={styles.tableWrapper}>
                    {loading ? (
                        <div className={styles.loadingContainer}>
                            <div className={styles.spinner} aria-hidden="true" />
                            <p>{championshipT('register.submitting')}</p>
                        </div>
                    ) : filteredTeams.length === 0 ? (
                        <div className={styles.emptyState}>
                            <p>{t('noTeams')}</p>
                        </div>
                    ) : (
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>{t('columns.team')}</th>
                                    <th>{t('columns.captain')}</th>
                                    <th>{t('columns.status')}</th>
                                    <th>{t('columns.payment')}</th>
                                    <th>{t('columns.created')}</th>
                                    <th>{t('columns.actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredTeams.map(team => (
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
                                                    <span className={styles.captainName}>{team.captain.name}</span>
                                                    <span className={styles.captainId}>{team.captain.riot_id}</span>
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
                                                        ? (locale === 'pt' ? 'Pago' : 'Paid')
                                                        : (locale === 'pt' ? 'Pendente' : 'Pending')}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={styles.date}>{formatDate(team.created_at)}</span>
                                            </td>
                                            <td>
                                                <div className={styles.actions}>
                                                    {(team.status === 'pending_approval' || team.status === 'pending_payment') && (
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
                                                </div>
                                            </td>
                                        </tr>
                                        {expandedTeam === team.id && (
                                            <tr className={styles.rosterRow}>
                                                <td colSpan={6}>
                                                    <div className={styles.rosterPanel}>
                                                        <h3 className={styles.rosterTitle}>{t('columns.team')}</h3>
                                                        <div className={styles.playersList}>
                                                            {team.players.map(player => (
                                                                <div key={player.id} className={styles.playerItem}>
                                                                    <span className={styles.playerRole}>{championshipT(`register.roles.${player.role}`)}</span>
                                                                    <span className={styles.playerName}>{player.full_name}</span>
                                                                    <span className={styles.playerNick}>{player.valorant_nick}</span>
                                                                    <span className={styles.playerRiot}>{player.riot_id}</span>
                                                                    <span className={styles.playerRank}>{player.rank}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
