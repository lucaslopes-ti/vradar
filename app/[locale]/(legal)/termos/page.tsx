
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import styles from '../legal.module.css';
import { getTranslations } from 'next-intl/server';
import { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { SEO_ROUTES, buildPageMetadata, truncateDescription } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'terms' });

    return buildPageMetadata({
        locale,
        route: SEO_ROUTES.terms,
        title: `${t('title')} | VRadar`,
        description: truncateDescription(t('acceptance.text')),
    });
}

export default function TermosPage() {
    const t = useTranslations('terms');
    const locale = useLocale();

    return (
        <>
            <Header />
            <main id="main-content" className={styles.legalPage}>
                <div className={styles.inner}>
                    <header className={styles.header}>
                        <Link href={`/${locale}`} className={styles.logo}>
                            <Image
                                src="/images/logo-vradar.png"
                                alt="VRadar"
                                width={40}
                                height={40}
                                className={styles.logoIcon}
                            />
                            <span className={styles.logoText}>VRadar</span>
                        </Link>
                    </header>

                    <h1 className={styles.title}>{t('title')}</h1>
                    <p className={styles.lastUpdated}>{t('lastUpdated')}</p>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('acceptance.title')}</h2>
                        <p className={styles.text}>{t('acceptance.text')}</p>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('license.title')}</h2>
                        <p className={styles.text}>{t('license.text')}</p>
                        <ul className={styles.list}>
                            {(t.raw('license.items') as string[]).map((item, i) => (
                                <li key={i}>{item}</li>
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('restrictions.title')}</h2>
                        <p className={styles.text}>{t('restrictions.text')}</p>
                        <ul className={styles.list}>
                            {(t.raw('restrictions.items') as string[]).map((item, i) => (
                                <li key={i}>{item}</li>
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('payment.title')}</h2>
                        <p className={styles.text}>{t('payment.text')}</p>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('disclaimer.title')}</h2>
                        <p className={styles.text}>{t('disclaimer.text')}</p>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('changes.title')}</h2>
                        <p className={styles.text}>{t('changes.text')}</p>
                    </section>

                    <div className={styles.contactInfo}>
                        <h3>{t('contact.title')}</h3>
                        <p>{t('contact.text')}</p>
                        <p>Email: <a href="mailto:vradar.oficial@gmail.com">vradar.oficial@gmail.com</a></p>
                    </div>

                    <Link href={`/${locale}`} className={styles.backLink}>
                        <svg className={styles.backIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M19 12H5M12 19l-7-7 7-7" />
                        </svg>
                        {t('back')}
                    </Link>
                </div>
            </main>
            <Footer />
        </>
    );
}
