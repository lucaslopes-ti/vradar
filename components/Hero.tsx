import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import DownloadCount from './DownloadCount';
import HeroVideo from './HeroVideo';
import styles from './Hero.module.css';

// Server component on purpose: the hero is the LCP area of the Google Ads
// landing page, so its copy ships no JS and is fully visible on first paint.
// Only the video facade below it hydrates.
export default function Hero() {
    const t = useTranslations('hero');
    const locale = useLocale();
    const words = t.raw('words') as string[];
    const trustItems = t.raw('trust') as string[];

    return (
        <section className={styles.hero} aria-labelledby="hero-title">
            <div className={styles.heroBackground} aria-hidden="true" />

            <div className={styles.heroContainer}>
                <div className={styles.top}>
                    <div className={styles.headline}>
                        <p className={styles.eyebrow}>
                            <span className={styles.eyebrowDot} aria-hidden="true" />
                            {t('eyebrow')}
                        </p>

                        <h1 id="hero-title" className={styles.title}>
                            <span className={styles.titleLine}>
                                {t('titleLead')}{' '}
                                <span className={styles.rotator} aria-hidden="true">
                                    {words.map((word) => (
                                        <span key={word} className={styles.word}>{word}</span>
                                    ))}
                                </span>
                                <span className={styles.srOnly}>{t('wordsSr')}</span>
                            </span>
                            <span className={styles.titleTail}>{t('titleTail')}</span>
                        </h1>
                    </div>

                    <div className={styles.pitch}>
                        <p className={styles.description}>{t('description')}</p>

                        <div className={styles.actions}>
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
                    </div>
                </div>

                <HeroVideo />
            </div>
        </section>
    );
}
