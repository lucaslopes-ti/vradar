'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import styles from '../admin.module.css';

export default function AdminLoginPage() {
    const locale = useLocale();
    const router = useRouter();
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const res = await fetch('/api/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password }),
            });

            const data = await res.json();

            if (res.ok && data.status === 'success') {
                router.push(`/${locale}/admin`);
                router.refresh();
            } else {
                setError(data.message || 'Senha incorreta');
            }
        } catch (err) {
            setError('Erro ao conectar com o servidor');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={styles.adminContainer} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className={styles.loginCard}>
                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                    <Image
                        src="/images/Logotipo sem fundo Vradar.png"
                        alt="VRadar"
                        width={64}
                        height={64}
                        style={{ borderRadius: '12px', marginBottom: '1rem' }}
                    />
                    <h1 className={styles.title}>Acesso Restrito</h1>
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
                        Painel de Controle VRadar
                    </p>
                </div>

                <form onSubmit={handleSubmit} className={styles.loginForm}>
                    <div className={styles.formGroup}>
                        <label className={styles.label}>Senha do Administrador</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className={styles.searchInput}
                            placeholder="••••••••"
                            required
                        />
                    </div>

                    {error && <div className={styles.errorMessage}>{error}</div>}

                    <button
                        type="submit"
                        className={styles.loginButton}
                        disabled={loading || !password}
                    >
                        {loading ? 'Verificando...' : 'Acessar Painel'}
                    </button>
                    <button
                        type="button"
                        onClick={() => router.push(`/${locale}`)}
                        className={styles.backButton}
                        style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }}
                    >
                        ← Voltar ao site
                    </button>
                </form>
            </div>
        </div>
    );
}
