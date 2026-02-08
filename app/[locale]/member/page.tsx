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

export default function MemberPage() {
    const t = useTranslations('member');
    const locale = useLocale();
    const router = useRouter();

    const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    useEffect(() => {
        // Check if user is logged in
        const session = localStorage.getItem('vradar_session');
        if (!session) {
            router.push(`/${locale}/login`);
            return;
        }

        try {
            const parsed = JSON.parse(session);
            if (!parsed.loggedIn) {
                router.push(`/${locale}/login`);
                return;
            }
            setIsAuthenticated(true);
        } catch {
            router.push(`/${locale}/login`);
            return;
        }

        // Fetch version info
        fetch('/api/version')
            .then(res => res.json())
            .then(data => setVersionInfo(data))
            .catch(console.error);
    }, [locale, router]);

    const handleLogout = () => {
        localStorage.removeItem('vradar_session');
        router.push(`/${locale}`);
    };

    if (!isAuthenticated) {
        return null;
    }

    return (
        <div className={styles.memberContainer}>
            <header className={styles.memberHeader}>
                <Link href={`/${locale}`} className={styles.logo}>
                    <Image
                        src="/images/Logotipo sem fundo Vradar.png"
                        alt="VRadar"
                        width={40}
                        height={40}
                        className={styles.logoIcon}
                    />
                    <span className={styles.logoText}>VRadar</span>
                </Link>

                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span className={styles.welcome}>{t('welcome')}</span>
                    <button onClick={handleLogout} className={styles.logoutButton}>
                        {t('logout')}
                    </button>
                </div>
            </header>

            <div className={styles.downloadCard}>
                <svg className={styles.downloadIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                </svg>

                <h1 className={styles.downloadTitle}>{t('downloadTitle')}</h1>
                <p className={styles.downloadDescription}>{t('downloadDescription')}</p>

                <a
                    href={versionInfo?.url || '/download/VRadar_Setup.exe'}
                    className={styles.downloadButton}
                    download
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    {t('downloadButton')}
                </a>

                {versionInfo && (
                    <p className={styles.version}>
                        {t('version')}: {versionInfo.version}
                    </p>
                )}

                <p className={styles.supportNote}>
                    {t('support').split('suporte')[0]}
                    <a href="mailto:suporte@vradar.com.br" className={styles.supportLink}>
                        suporte@vradar.com.br
                    </a>
                </p>
            </div>
        </div>
    );
}
