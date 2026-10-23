'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import DownloadCount from './DownloadCount';
import styles from './CTA.module.css';

export default function CTA() {
    const t = useTranslations('cta');
    const locale = useLocale();

    return (
        <section className={styles.cta} aria-labelledby="cta-title">
            <div className={styles.inner}>
                <h2 id="cta-title" className={styles.title}>{t('title')}</h2>
                <p className={styles.description}>{t('description')}</p>
                <div className={styles.actions}>
                    <Link href={`/${locale}/registro`} className={styles.button}>
                        {t('button')}
                    </Link>
                    <a href="#pricing" className={styles.secondary}>
                        {t('secondary')}
                    </a>
                </div>
                <DownloadCount className={styles.downloads} label={t('downloads')} />
            </div>
        </section>
    );
}
