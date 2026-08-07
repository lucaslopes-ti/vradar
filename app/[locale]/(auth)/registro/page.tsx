'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import styles from '../auth.module.css';

type Step = 'register' | 'verify';

export default function RegisterPage() {
    const t = useTranslations('register');
    const locale = useLocale();
    const router = useRouter();

    const [step, setStep] = useState<Step>('register');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [resendLoading, setResendLoading] = useState(false);
    const [resendSuccess, setResendSuccess] = useState(false);

    const handleRegister = async (e: React.FormEvent) => {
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
            const response = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password }),
            });

            const data = await response.json();

            if (data.status === 'verification_required') {
                setStep('verify');
                setError('');
            } else {
                setError(data.message || t('errors.generic'));
            }
        } catch {
            setError(t('errors.generic'));
        } finally {
            setLoading(false);
        }
    };

    const handleVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await fetch('/api/verify-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, code }),
            });

            const data = await response.json();

            if (data.status === 'success') {
                // Full page load (not router.push): the redirect target is often a
                // rewritten championship URL that client-side navigation cannot resolve.
                const searchParams = new URLSearchParams(globalThis.location.search);
                const redirectTo = searchParams.get('redirect');
                if (redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('//')) {
                    window.location.href = redirectTo;
                } else {
                    router.push(`/${locale}/member`);
                }
            } else {
                setError(data.message || t('errors.invalidCode'));
            }
        } catch {
            setError(t('errors.generic'));
        } finally {
            setLoading(false);
        }
    };

    const handleResendCode = async () => {
        setResendLoading(true);
        setResendSuccess(false);
        try {
            await fetch('/api/resend-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
            });
            setResendSuccess(true);
            setTimeout(() => setResendSuccess(false), 5000);
        } catch {
            setError(t('errors.generic'));
        } finally {
            setResendLoading(false);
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

                {step === 'register' ? (
                    <>
                        <div className={styles.header}>
                            <h1 className={styles.title}>{t('title')}</h1>
                            <p className={styles.subtitle}>{t('subtitle')}</p>
                        </div>

                        <form onSubmit={handleRegister} className={styles.form}>
                            {error && <div className={styles.error}>{error}</div>}

                            <div className={styles.field}>
                                <label htmlFor="name" className={styles.label}>{t('name')}</label>
                                <input
                                    id="name"
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder={t('namePlaceholder')}
                                    className={styles.input}
                                    required
                                />
                            </div>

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

                        <p className={styles.footer}>
                            {t('hasAccount')}{' '}
                            <Link href={`/${locale}/login`} className={styles.footerLink}>
                                {t('loginLink')}
                            </Link>
                        </p>
                    </>
                ) : (
                    <>
                        <div className={styles.header}>
                            <div className={styles.verifyIcon}>
                                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: '#6366f1' }}>
                                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                    <polyline points="9 12 11 14 15 10" />
                                </svg>
                            </div>
                            <h1 className={styles.title}>{t('verifyTitle')}</h1>
                            <p className={styles.subtitle}>
                                {t('verifySent')} <strong>{email}</strong>
                            </p>
                        </div>

                        <form onSubmit={handleVerify} className={styles.form}>
                            {error && <div className={styles.error}>{error}</div>}
                            {resendSuccess && <div className={styles.success}>{t('codeResent')}</div>}

                            <div className={styles.field}>
                                <label htmlFor="code" className={styles.label}>{t('codeLabel')}</label>
                                <input
                                    id="code"
                                    type="text"
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    placeholder="000000"
                                    className={`${styles.input} ${styles.codeInput}`}
                                    required
                                    maxLength={6}
                                    pattern="[0-9]{6}"
                                    autoComplete="one-time-code"
                                    inputMode="numeric"
                                />
                            </div>

                            <button type="submit" className={styles.submitButton} disabled={loading || code.length !== 6}>
                                {loading ? t('verifying') : t('verifyButton')}
                            </button>
                        </form>

                        <p className={styles.footer}>
                            {t('noCode')}{' '}
                            <button
                                onClick={handleResendCode}
                                className={styles.footerLink}
                                disabled={resendLoading}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                            >
                                {resendLoading ? t('resending') : t('resendCode')}
                            </button>
                        </p>
                    </>
                )}
            </div>
        </div>
    );
}
