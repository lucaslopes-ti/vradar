'use client';

import { useEffect, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import styles from '../(auth)/auth.module.css';

interface VersionInfo {
    version: string;
    url: string;
    mandatory: boolean;
}

interface UserInfo {
    name: string;
    email: string;
    paid: boolean;
    trialActive?: boolean;
    trialDaysLeft?: number;
}

export default function MemberPage() {
    const t = useTranslations('member');
    const locale = useLocale();
    const router = useRouter();

    const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
    const [user, setUser] = useState<UserInfo | null>(null);
    const [loading, setLoading] = useState(true);
    const [checkoutLoading, setCheckoutLoading] = useState(false);
    const [downloadCount, setDownloadCount] = useState<number | null>(null);

    useEffect(() => {
        // Fetch user info and version info
        Promise.all([
            fetch('/api/me').then(res => res.json()),
            fetch('/api/version').then(res => res.json()),
            fetch('/api/download-count').then(res => res.json()),
        ])
            .then(([userData, versionData, countData]) => {
                if (userData.status === 'success') {
                    setUser(userData.user);
                }
                setVersionInfo(versionData);
                setDownloadCount(countData.count ?? 0);
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const handleLogout = async () => {
        try {
            await fetch('/api/auth/logout', { method: 'POST' });
        } catch (error) {
            console.error('Logout error:', error);
        }
        router.push(`/${locale}`);
    };

    const handleCheckout = async () => {
        setCheckoutLoading(true);
        try {
            const response = await fetch('/api/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ locale }),
            });
            const data = await response.json();
            if (data.url) {
                window.location.href = data.url;
            }
        } catch (error) {
            console.error('Checkout error:', error);
        } finally {
            setCheckoutLoading(false);
        }
    };

    if (loading) {
        return (
            <div className={styles.memberContainer}>
                <header className={styles.memberHeader}>
                    <Link href={`/${locale}`} className={styles.logo}>
                        <Image
                            src="/images/logo-vradar.png"
                            alt="VRadar"
                            width={40}
                            height={40}
                            className={styles.logoIcon}
                        />
                        <span className={styles.logoText}>VRadar</span>
                    </Link>
                </header>
                <div className={styles.downloadCard}>
                    <p className={styles.downloadDescription}>{t('loading')}</p>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.memberContainer}>
            <header className={styles.memberHeader}>
                <Link href={`/${locale}`} className={styles.logo}>
                    <Image
                        src="/images/logo-vradar.png"
                        alt="VRadar"
                        width={40}
                        height={40}
                        className={styles.logoIcon}
                    />
                    <span className={styles.logoText}>VRadar</span>
                </Link>

                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span className={styles.welcome}>
                        {user?.name ? `${t('welcomeName')}, ${user.name}!` : t('welcome')}
                    </span>
                    <button onClick={handleLogout} className={styles.logoutButton}>
                        {t('logout')}
                    </button>
                </div>
            </header>

            {user?.paid || user?.trialActive ? (
                /* PAID OR TRIAL USER - Show download card */
                <div className={styles.downloadCard}>
                    {!user?.paid && user?.trialActive && (
                        <div style={{ backgroundColor: '#fef3c7', color: '#b45309', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', textAlign: 'center', fontWeight: 500 }}>
                            {t('trialActive', { days: user.trialDaysLeft ?? 0 })}
                            <button
                                onClick={handleCheckout}
                                disabled={checkoutLoading}
                                style={{ display: 'block', margin: '0.5rem auto 0', padding: '0.5rem 1rem', backgroundColor: '#b45309', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                            >
                                {checkoutLoading ? t('redirecting') : t('upgradeNow')}
                            </button>
                        </div>
                    )}
                    <svg className={styles.downloadIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>

                    <h1 className={styles.downloadTitle}>{t('downloadTitle')}</h1>
                    <p className={styles.downloadDescription}>{t('downloadDescription')}</p>

                    <a
                        href={`${versionInfo?.url ?? '/api/download'}?v=${Date.now()}`}
                        className={`${styles.downloadButton} ${styles.downloadPrimaryButton}`}
                        download
                        onClick={() => {
                            fetch('/api/download-count', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    email: user?.email ?? 'unknown',
                                    version: versionInfo?.version ?? 'unknown',
                                }),
                            })
                                .then(res => res.json())
                                .then(data => setDownloadCount(data.count))
                                .catch(console.error);
                        }}
                    >
                        <span className={styles.downloadButtonIcon} aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                        </span>
                        <span className={styles.downloadButtonCopy}>
                            <span className={styles.downloadButtonLabel}>{t('downloadButton')}</span>
                            {downloadCount !== null && (
                                <span className={styles.downloadButtonMeta}>
                                    ({downloadCount.toLocaleString()} downloads)
                                </span>
                            )}
                        </span>
                    </a>

                    {versionInfo && (
                        <p className={styles.version}>
                            {t('version')}: {versionInfo.version}
                        </p>
                    )}

                    <p className={styles.supportNote}>
                        {t('support')}{' '}
                        <a href="mailto:vradar.oficial@gmail.com" className={styles.supportLink}>
                            vradar.oficial@gmail.com
                        </a>
                    </p>
                </div>
            ) : (
                /* UNPAID USER AND EXPIRED TRIAL - Show payment required card */
                <div className={styles.downloadCard}>
                    <svg className={styles.downloadIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: '#ef4444' }}>
                        <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                        <line x1="1" y1="10" x2="23" y2="10" />
                    </svg>

                    <h1 className={styles.downloadTitle}>{user?.trialDaysLeft === 0 ? t('trialExpired') : t('paymentRequired')}</h1>
                    <p className={styles.downloadDescription}>{user?.trialDaysLeft === 0 ? t('trialExpiredDescription') : t('paymentDescription')}</p>

                    <button
                        onClick={handleCheckout}
                        className={styles.downloadButton}
                        disabled={checkoutLoading}
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                        {checkoutLoading ? t('redirecting') : t('upgradeNow')}
                    </button>

                    <p className={styles.supportNote}>
                        {t('guarantee')}
                    </p>
                </div>
            )}
        </div>
    );
}
