'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import styles from '../auth.module.css';

export default function LoginPage() {
    const t = useTranslations('login');
    const locale = useLocale();
    const router = useRouter();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });

            const data = await response.json();

            if (data.status === 'aprovado') {
                // Cookie is set by the API, so just redirect.
                // Use a full page load instead of router.push: the redirect target is
                // often a rewritten URL (e.g. /pt/torneio-valorant/inscrever) that the
                // client-side router cannot resolve through middleware + rewrites.
                // A hard navigation re-runs middleware and rewrites server-side.
                const searchParams = new URLSearchParams(globalThis.location.search);
                const redirectTo = searchParams.get('redirect');
                if (redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('//')) {
                    window.location.href = redirectTo;
                } else {
                    router.push(`/${locale}/member`);
                }
            } else {
                setError(data.mensagem || data.message || t('errors.invalidCredentials'));
            }
        } catch {
            setError(t('errors.generic'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={styles.container}>
            <div className={styles.background} />
            <div className={styles.card}>
                <Link href={`/${locale}`} className={styles.logo}>
                    <Image
                        src="/images/logo-vradar.png"
                        alt="VRadar"
                        width={48}
                        height={48}
                        className={styles.logoIcon}
                    />
                    <span className={styles.logoText}>VRadar</span>
                </Link>

                <div className={styles.header}>
                    <h1 className={styles.title}>{t('title')}</h1>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <form onSubmit={handleSubmit} className={styles.form}>
                    {error && <div className={styles.error}>{error}</div>}

                    <div className={styles.field}>
                        <label htmlFor="email" className={styles.label}>{t('email')}</label>
                        <input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={t('emailPlaceholder')}
                            className={styles.input}
                            required
                        />
                    </div>

                    <div className={styles.field}>
                        <label htmlFor="password" className={styles.label}>{t('password')}</label>
                        <input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={t('passwordPlaceholder')}
                            className={styles.input}
                            required
                        />
                    </div>

                    <Link href={`/${locale}/recuperar-senha`} className={styles.forgotLink}>
                        {t('forgotPassword')}
                    </Link>

                    <button type="submit" className={styles.submitButton} disabled={loading}>
                        {loading ? t('loading') : t('submit')}
                    </button>
                </form>

                <p className={styles.footer}>
                    {t('noAccount')}{' '}
                    <Link href={`/${locale}/registro`} className={styles.footerLink}>
                        {t('buyNow')}
                    </Link>
                </p>
            </div>
        </div>
    );
}
