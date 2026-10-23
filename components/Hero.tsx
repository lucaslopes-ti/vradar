import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import HeroVideo from './HeroVideo';
import styles from './Hero.module.css';

// Server component on purpose: the hero is the LCP area of the Google Ads
// landing page, so its copy ships no JS and is fully visible on first paint.
// Only the video facade beside it hydrates.
export default function Hero() {
    const t = useTranslations('hero');
    const locale = useLocale();
    const words = t.raw('words') as string[];

    return (
        <section className={styles.hero} aria-labelledby="hero-title">
            <div className={styles.heroContainer}>
                <div className={styles.copy}>
                    <h1 id="hero-title" className={styles.title}>
                        {t('titleLead')}{' '}
                        <span className={styles.rotator} aria-hidden="true">
                            {words.map((word) => (
                                <span key={word} className={styles.word}>{word}</span>
                            ))}
                        </span>
                        <span className={styles.srOnly}>{t('wordsSr')}</span>{' '}
                        {t('titleTail')}
                    </h1>
                    <p className={styles.description}>{t('description')}</p>

                    <div className={styles.ctas}>
                        <Link href={`/${locale}/registro`} className={styles.ctaPrimary}>
                            {t('cta')}
                        </Link>
                        <a href="#demo" className={styles.ctaSecondary}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M8 5v14l11-7z" />
                            </svg>
                            {t('cta_secondary')}
                        </a>
                    </div>
                </div>

                <div className={styles.stage}>
                    <HeroVideo />
                </div>
            </div>
        </section>
    );
}
