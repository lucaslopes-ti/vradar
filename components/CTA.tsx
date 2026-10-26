'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import DownloadCount from './DownloadCount';
import { useScrollAnimation } from './useScrollAnimation';
import styles from './CTA.module.css';

export default function CTA() {
    const t = useTranslations('cta');
    const locale = useLocale();
    // The sweep has to start when the panel actually comes into view, so
    // the visitor sees it arrive instead of finding it already over.
    const [sectionRef, isVisible] = useScrollAnimation<HTMLElement>({ threshold: 0.25 });

    return (
        <section
            ref={sectionRef}
            className={`${styles.cta} ${isVisible ? styles.visible : ''}`}
            aria-labelledby="cta-title"
        >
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
