'use client';

import { useTranslations, useLocale } from 'next-intl';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import styles from './Header.module.css';

export default function Header() {
    const t = useTranslations('nav');
    const locale = useLocale();
    const router = useRouter();
    const pathname = usePathname();
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 50);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const switchLocale = () => {
        const newLocale = locale === 'pt' ? 'en' : 'pt';
        // Get the current path without locale prefix
        let currentPath = pathname;
        if (pathname.startsWith(`/${locale}`)) {
            currentPath = pathname.substring(locale.length + 1) || '/';
        }
        // Navigate to the new locale
        window.location.href = `/${newLocale}${currentPath === '/' ? '' : currentPath}`;
    };

    const scrollToSection = (id: string) => {
        const element = document.getElementById(id);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
    };

    return (
        <header className={`${styles.header} ${scrolled ? styles.headerScrolled : ''}`}>
            <div className={styles.headerContent}>
                <Link href={`/${locale}`} className={styles.logo}>
                    <Image
                        src="/images/Logotipo sem fundo Vradar.png"
                        alt="VRadar"
                        width={80}
                        height={80}
                        className={styles.logoIcon}
                    />
                    <span className={styles.logoText}>VRadar</span>
                </Link>

                <nav className={styles.nav}>
                    <ul className={styles.navLinks}>
                        <li>
                            <button onClick={() => scrollToSection('features')} className={styles.navLink}>
                                {t('features')}
                            </button>
                        </li>
                        <li>
                            <button onClick={() => scrollToSection('pricing')} className={styles.navLink}>
                                {t('pricing')}
                            </button>
                        </li>
                        <li>
                            <button onClick={() => scrollToSection('faq')} className={styles.navLink}>
                                {t('faq')}
                            </button>
                        </li>
                    </ul>

                    <div className={styles.navActions}>
                        <button onClick={switchLocale} className={styles.langButton}>
                            {locale === 'pt' ? '🇧🇷 PT' : '🇺🇸 EN'}
                        </button>
                        <Link href={`/${locale}/login`} className={styles.loginButton}>
                            {t('login')}
                        </Link>
                    </div>

                    <button className={styles.mobileMenuButton}>
                        <svg className={styles.mobileMenuIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                        </svg>
                    </button>
                </nav>
            </div>
        </header>
    );
}
