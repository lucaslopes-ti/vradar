'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import styles from '../auth.module.css';

export default function RedefinirSenhaPage() {
    const t = useTranslations('resetPassword');
    const locale = useLocale();
    const searchParams = useSearchParams();
    const token = searchParams.get('token');

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (password !== confirmPassword) {
            setError(t('errors.passwordMismatch'));
            return;
        }

        if (password.length < 6) {
            setError(t('errors.passwordTooShort'));
            return;
        }

        setLoading(true);

        try {
            const response = await fetch('/api/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, newPassword: password }),
            });

            const data = await response.json();

            if (data.status === 'success') {
                setSuccess(true);
            } else {
                setError(data.message || t('errors.generic'));
            }
        } catch {
            setError(t('errors.generic'));
        } finally {
            setLoading(false);
        }
    };

    if (!token) {
        return (
            <div className={styles.container}>
                <div className={styles.background} />
                <div className={styles.card}>
                    <div className={styles.header}>
                        <h1 className={styles.title}>{t('invalidLink')}</h1>
                        <p className={styles.subtitle}>{t('invalidLinkDescription')}</p>
                    </div>
                    <Link href={`/${locale}/recuperar-senha`} className={styles.submitButton} style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}>
                        {t('requestNew')}
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.container}>
            <div className={styles.background} />
            <div className={styles.card}>
                <Link href={`/${locale}`} className={styles.logo}>
                    <Image
                        src="/images/Logotipo sem fundo Vradar.png"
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

                {success ? (
                    <div>
                        <div className={styles.success}>{t('success')}</div>
                        <Link href={`/${locale}/login`} className={styles.submitButton} style={{ display: 'block', textAlign: 'center', textDecoration: 'none', marginTop: '1rem' }}>
                            {t('goToLogin')}
                        </Link>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className={styles.form}>
                        {error && <div className={styles.error}>{error}</div>}

                        <div className={styles.field}>
                            <label htmlFor="password" className={styles.label}>{t('newPassword')}</label>
                            <input
                                id="password"
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder={t('newPasswordPlaceholder')}
                                className={styles.input}
                                required
                                minLength={6}
                            />
                        </div>

                        <div className={styles.field}>
                            <label htmlFor="confirmPassword" className={styles.label}>{t('confirmPassword')}</label>
                            <input
                                id="confirmPassword"
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder={t('confirmPasswordPlaceholder')}
                                className={styles.input}
                                required
                                minLength={6}
                            />
                        </div>

                        <button type="submit" className={styles.submitButton} disabled={loading}>
                            {loading ? t('loading') : t('submit')}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
