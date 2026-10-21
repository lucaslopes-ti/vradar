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
        handleScroll();
        window.addEventListener('scroll', handleScroll, { passive: true });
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
        let currentPath = pathname;
        if (pathname.startsWith(`/${locale}`)) {
            currentPath = pathname.substring(locale.length + 1) || '/';
        }

        const pathMap: Record<string, Record<string, string>> = {
            '/torneio-valorant': { 'pt': '/torneio-valorant', 'en': '/valorant-tournament' },
            '/torneio-valorant/inscrever': { 'pt': '/torneio-valorant/inscrever', 'en': '/valorant-tournament/register' },
            '/torneio-valorant/times': { 'pt': '/torneio-valorant/times', 'en': '/valorant-tournament/teams' },
            '/torneio-valorant/sucesso': { 'pt': '/torneio-valorant/sucesso', 'en': '/valorant-tournament/success' },
            '/valorant-tournament': { 'pt': '/torneio-valorant', 'en': '/valorant-tournament' },
            '/valorant-tournament/register': { 'pt': '/torneio-valorant/inscrever', 'en': '/valorant-tournament/register' },
            '/valorant-tournament/teams': { 'pt': '/torneio-valorant/times', 'en': '/valorant-tournament/teams' },
            '/valorant-tournament/success': { 'pt': '/torneio-valorant/sucesso', 'en': '/valorant-tournament/success' },
        };

        const mappedPath = pathMap[currentPath]?.[newLocale] || currentPath;
        globalThis.location.href = `/${newLocale}${mappedPath === '/' ? '' : mappedPath}`;
    };

    // On the home page use bare hashes so the browser just scrolls; elsewhere
    // go back to the home page section.
    const isHome = pathname === '/' || pathname === `/${locale}`;
    const sectionHref = (id: string) => (isHome ? `#${id}` : `/${locale}#${id}`);

    const sectionLinks = [
        { id: 'demo', label: t('demo') },
        { id: 'features', label: t('features') },
        { id: 'pricing', label: t('pricing') },
        { id: 'faq', label: t('faq') },
    ];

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

    const langIcon = (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
    );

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

                <nav className={styles.nav} aria-label={t('main')}>
                    <ul className={styles.navLinks}>
                        {sectionLinks.map(({ id, label }) => (
                            <li key={id}>
                                <a href={sectionHref(id)} className={styles.navLink}>
                                    {label}
                                </a>
                            </li>
                        ))}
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
                            {langIcon}
                            {locale === 'pt' ? 'PT' : 'EN'}
                        </button>
                        <Link href={`/${locale}/login`} className={styles.loginButton}>
                            {t('login')}
                        </Link>
                        <Link href={`/${locale}/registro`} className={styles.trialButton}>
                            {t('freeTrial')}
                        </Link>
                    </div>

                    <Link href={`/${locale}/registro`} className={styles.mobileTrialButton}>
                        {t('freeTrial')}
                    </Link>

                    <button
                        className={`${styles.mobileMenuButton} ${mobileMenuOpen ? styles.mobileMenuButtonOpen : ''}`}
                        onClick={toggleMobileMenu}
                        aria-label={mobileMenuOpen ? t('closeMenu') : t('openMenu')}
                        aria-expanded={mobileMenuOpen}
                        aria-controls="mobile-menu"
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
                <div id="mobile-menu" className={styles.mobileMenu}>
                    <ul className={styles.mobileNavLinks}>
                        {sectionLinks.map(({ id, label }) => (
                            <li key={id}>
                                <a href={sectionHref(id)} className={styles.mobileNavLink} onClick={() => setMobileMenuOpen(false)}>
                                    {label}
                                </a>
                            </li>
                        ))}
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
                            {langIcon}
                            {locale === 'pt' ? 'PT' : 'EN'}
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
