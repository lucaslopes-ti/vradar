import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import DownloadCount from './DownloadCount';
import RadarHud from './RadarHud';
import styles from './Hero.module.css';

// Server component on purpose: the hero is the LCP area of the Google Ads
// landing page, so it ships no JS and renders its text fully visible.
export default function Hero() {
    const t = useTranslations('hero');
    const locale = useLocale();
    const trustItems = t.raw('trust') as string[];

    return (
        <section className={styles.hero} aria-labelledby="hero-title">
            <div className={styles.heroBackground} aria-hidden="true" />

            <div className={styles.heroContainer}>
                <div className={styles.heroContent}>
                    <p className="hud-eyebrow">{t('eyebrow')}</p>

                    <h1 id="hero-title" className={styles.title}>
                        {t.rich('title', {
                            hl: (chunks) => <span className={styles.titleHighlight}>{chunks}</span>,
                        })}
                    </h1>

                    <p className={styles.description}>{t('description')}</p>

                    <div className={styles.ctas}>
                        <Link href={`/${locale}/registro`} className={styles.ctaPrimary}>
                            {t('cta')}
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                                <path d="M5 12h14M12 5l7 7-7 7" />
                            </svg>
                        </Link>
                        <a href="#demo" className={styles.ctaSecondary}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M8 5v14l11-7z" />
                            </svg>
                            {t('cta_secondary')}
                        </a>
                    </div>

                    <ul className={styles.trustList}>
                        {trustItems.map((item) => (
                            <li key={item} className={styles.trustItem}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                                    <path d="M20 6L9 17l-5-5" />
                                </svg>
                                {item}
                            </li>
                        ))}
                    </ul>

                    <DownloadCount className={styles.highlight} label={t('downloads')} />
                </div>

                <div className={styles.heroVisual}>
                    <RadarHud />
                </div>
            </div>
        </section>
    );
}
