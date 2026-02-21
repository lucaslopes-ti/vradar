'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import styles from './admin.module.css';

interface User {
    id: number;
    name: string;
    email: string;
    paid: boolean;
    email_verified: boolean;
    created_at: string;
}

export default function AdminPage() {
    const locale = useLocale();
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [accessDenied, setAccessDenied] = useState(false);
    const [search, setSearch] = useState('');
    const [togglingId, setTogglingId] = useState<number | null>(null);

    useEffect(() => {
        fetch('/api/admin/users')
            .then(res => {
                if (res.status === 403 || res.status === 401) {
                    setAccessDenied(true);
                    return null;
                }
                return res.json();
            })
            .then(data => {
                if (data?.status === 'success') {
                    setUsers(data.users);
                }
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const togglePaid = async (userId: number, currentPaid: boolean) => {
        setTogglingId(userId);
        try {
            const res = await fetch('/api/admin/users', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, paid: !currentPaid }),
            });
            if (res.ok) {
                setUsers(prev =>
                    prev.map(u => u.id === userId ? { ...u, paid: !currentPaid } : u)
                );
            }
        } catch (error) {
            console.error('Toggle error:', error);
        } finally {
            setTogglingId(null);
        }
    };

    const filteredUsers = users.filter(u => {
        const q = search.toLowerCase();
        return (
            (u.name || '').toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q)
        );
    });

    const totalUsers = users.length;
    const paidUsers = users.filter(u => u.paid).length;
    const verifiedUsers = users.filter(u => u.email_verified).length;

    const formatDate = (dateStr: string) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    if (loading) {
        return (
            <div className={styles.adminContainer}>
                <div className={styles.loadingContainer}>
                    <p className={styles.loadingText}>Carregando...</p>
                </div>
            </div>
        );
    }

    if (accessDenied) {
        return (
            <div className={styles.adminContainer}>
                <div className={styles.accessDenied}>
                    <div className={styles.accessDeniedIcon}>🚫</div>
                    <h2 className={styles.accessDeniedTitle}>Acesso Negado</h2>
                    <p className={styles.accessDeniedText}>
                        Você não tem permissão para acessar esta página.
                    </p>
                    <Link href={`/${locale}`} className={styles.backButton} style={{ marginTop: '1.5rem', display: 'inline-flex' }}>
                        ← Voltar ao início
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.adminContainer}>
            <header className={styles.adminHeader}>
                <div className={styles.headerLeft}>
                    <Link href={`/${locale}`} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none' }}>
                        <Image
                            src="/images/Logotipo sem fundo Vradar.png"
                            alt="VRadar"
                            width={36}
                            height={36}
                            style={{ borderRadius: '6px' }}
                        />
                    </Link>
                    <h1 className={styles.title}>Painel Admin</h1>
                </div>
                <Link href={`/${locale}/member`} className={styles.backButton}>
                    ← Área do Membro
                </Link>
            </header>

            {/* Stats */}
            <div className={styles.statsRow}>
                <div className={styles.statCard}>
                    <div className={styles.statValue}>{totalUsers}</div>
                    <div className={styles.statLabel}>Usuários</div>
                </div>
                <div className={styles.statCard}>
                    <div className={styles.statValue}>{paidUsers}</div>
                    <div className={styles.statLabel}>Pagos</div>
                </div>
                <div className={styles.statCard}>
                    <div className={styles.statValue}>{totalUsers - paidUsers}</div>
                    <div className={styles.statLabel}>Não Pagos</div>
                </div>
                <div className={styles.statCard}>
                    <div className={styles.statValue}>{verifiedUsers}</div>
                    <div className={styles.statLabel}>Verificados</div>
                </div>
            </div>

            {/* Search */}
            <div className={styles.searchWrapper}>
                <input
                    type="text"
                    placeholder="🔍 Buscar por nome ou email..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className={styles.searchInput}
                />
            </div>

            {/* Users Table */}
            <div className={styles.tableWrapper}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>Usuário</th>
                            <th>Email Verificado</th>
                            <th>Status Pagamento</th>
                            <th>Cadastro</th>
                            <th>Ação</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredUsers.length === 0 ? (
                            <tr>
                                <td colSpan={5} className={styles.emptyState}>
                                    {search ? 'Nenhum usuário encontrado' : 'Nenhum usuário cadastrado'}
                                </td>
                            </tr>
                        ) : (
                            filteredUsers.map(user => (
                                <tr key={user.id}>
                                    <td>
                                        <div className={styles.userName}>{user.name || '—'}</div>
                                        <div className={styles.userEmail}>{user.email}</div>
                                    </td>
                                    <td>
                                        <span className={`${styles.badge} ${user.email_verified ? styles.badgeVerified : styles.badgeUnverified}`}>
                                            <span className={styles.badgeDot}></span>
                                            {user.email_verified ? 'Verificado' : 'Pendente'}
                                        </span>
                                    </td>
                                    <td>
                                        <span className={`${styles.badge} ${user.paid ? styles.badgePaid : styles.badgeUnpaid}`}>
                                            <span className={styles.badgeDot}></span>
                                            {user.paid ? 'Pago' : 'Não Pago'}
                                        </span>
                                    </td>
                                    <td>
                                        <span className={styles.date}>{formatDate(user.created_at)}</span>
                                    </td>
                                    <td>
                                        <button
                                            className={`${styles.toggleButton} ${user.paid ? styles.toggleDeactivate : styles.toggleActivate}`}
                                            onClick={() => togglePaid(user.id, user.paid)}
                                            disabled={togglingId === user.id}
                                        >
                                            {togglingId === user.id
                                                ? '...'
                                                : user.paid
                                                    ? 'Revogar'
                                                    : 'Ativar'}
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
