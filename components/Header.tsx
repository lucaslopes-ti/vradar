'use client';

import { useTranslations, useLocale } from 'next-intl';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import { getChampionshipUrl } from '@/lib/championship-urls';
import styles from './Header.module.css';

export default function Header() {
    const t = useTranslations('nav');
    const locale = useLocale();
    const pathname = usePathname();
    const [scrolled, setScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 50);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Close mobile menu on resize to desktop
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth > 900) {
                setMobileMenuOpen(false);
            }
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const switchLocale = () => {
        const newLocale = locale === 'pt' ? 'en' : 'pt';
        // Get the current path without locale prefix
        let currentPath = pathname;
        if (pathname.startsWith(`/${locale}`)) {
            currentPath = pathname.substring(locale.length + 1) || '/';
        }
        // Navigate to the new locale
        globalThis.location.href = `/${newLocale}${currentPath === '/' ? '' : currentPath}`;
    };

    const scrollToSection = (id: string) => {
        setMobileMenuOpen(false);
        const element = document.getElementById(id);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
    };

    const toggleMobileMenu = () => {
        setMobileMenuOpen(!mobileMenuOpen);
    };

    // Lock body scroll when mobile menu is open
    useEffect(() => {
        if (mobileMenuOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [mobileMenuOpen]);

    return (
        <header className={`${styles.header} ${scrolled ? styles.headerScrolled : ''}`}>
            <div className={styles.headerContent}>
                <Link href={`/${locale}`} className={styles.logo}>
                    <Image
                        src="/images/logo-vradar.png"
                        alt="VRadar"
                        width={80}
                        height={80}
                        className={styles.logoIcon}
                        priority
                        fetchPriority="high"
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
                        <li>
                            <Link href={getChampionshipUrl(locale)} className={styles.navLink}>
                                {t('valorantCup')}
                            </Link>
                        </li>
                        <li>
                            <Link href={`/${locale}/download`} className={styles.navLink}>
                                {t('installGuide')}
                            </Link>
                        </li>
                    </ul>

                    <div className={styles.navActions}>
                        <button onClick={switchLocale} className={styles.langButton} aria-label={locale === 'pt' ? 'Switch to English' : 'Mudar para Português'}>
                            {locale === 'pt' ? '🇧🇷 PT' : '🇺🇸 EN'}
                        </button>
                        <Link href={`/${locale}/login`} className={styles.loginButton}>
                            {t('login')}
                        </Link>
                    </div>

                    <button
                        className={`${styles.mobileMenuButton} ${mobileMenuOpen ? styles.mobileMenuButtonOpen : ''}`}
                        onClick={toggleMobileMenu}
                        aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
                        aria-expanded={mobileMenuOpen}
                    >
                        {mobileMenuOpen ? (
                            <svg className={styles.mobileMenuIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        ) : (
                            <svg className={styles.mobileMenuIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        )}
                    </button>
                </nav>
            </div>

            {/* Mobile Menu Overlay */}
            {mobileMenuOpen && (
                <div className={styles.mobileMenu}>
                    <ul className={styles.mobileNavLinks}>
                        <li>
                            <button onClick={() => scrollToSection('features')} className={styles.mobileNavLink}>
                                {t('features')}
                            </button>
                        </li>
                        <li>
                            <button onClick={() => scrollToSection('pricing')} className={styles.mobileNavLink}>
                                {t('pricing')}
                            </button>
                        </li>
                        <li>
                            <button onClick={() => scrollToSection('faq')} className={styles.mobileNavLink}>
                                {t('faq')}
                            </button>
                        </li>
                        <li>
                            <Link href={getChampionshipUrl(locale)} className={styles.mobileNavLink} onClick={() => setMobileMenuOpen(false)}>
                                {t('valorantCup')}
                            </Link>
                        </li>
                        <li>
                            <Link href={`/${locale}/download`} className={styles.mobileNavLink} onClick={() => setMobileMenuOpen(false)}>
                                {t('installGuide')}
                            </Link>
                        </li>
                    </ul>
                    <div className={styles.mobileActions}>
                        <button onClick={switchLocale} className={styles.langButton} aria-label={locale === 'pt' ? 'Switch to English' : 'Mudar para Português'}>
                            {locale === 'pt' ? '🇧🇷 PT' : '🇺🇸 EN'}
                        </button>
                        <Link href={`/${locale}/login`} className={styles.mobileLoginButton} onClick={() => setMobileMenuOpen(false)}>
                            {t('login')}
                        </Link>
                    </div>
                </div>
            )}
        </header>
    );
}
