'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import styles from '../auth.module.css';

export default function RecuperarSenhaPage() {
    const t = useTranslations('forgotPassword');
    const locale = useLocale();

    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await fetch('/api/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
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
                    <div className={styles.success}>{t('success')}</div>
                ) : (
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

                        <button type="submit" className={styles.submitButton} disabled={loading}>
                            {loading ? t('loading') : t('submit')}
                        </button>
                    </form>
                )}

                <Link href={`/${locale}/login`} className={styles.backLink}>
                    <svg className={styles.backIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M19 12H5M12 19l-7-7 7-7" />
                    </svg>
                    {t('backToLogin')}
                </Link>
            </div>
        </div>
    );
}
