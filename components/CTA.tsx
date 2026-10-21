'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import styles from './CTA.module.css';

export default function CTA() {
    const t = useTranslations('cta');
    const locale = useLocale();

    return (
        <section className={styles.cta} aria-labelledby="cta-title">
            <div className={styles.inner}>
                <div className={styles.radarGlyph} aria-hidden="true" />
                <h2 id="cta-title" className={styles.title}>{t('title')}</h2>
                <p className={styles.description}>{t('description')}</p>
                <div className={styles.actions}>
                    <Link href={`/${locale}/registro`} className={styles.button}>
                        {t('button')}
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                            <path d="M5 12h14M12 5l7 7-7 7" />
                        </svg>
                    </Link>
                    <a href="#pricing" className={styles.secondary}>
                        {t('secondary')}
                    </a>
                </div>
            </div>
        </section>
    );
}
