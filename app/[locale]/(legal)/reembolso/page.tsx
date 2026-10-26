
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import styles from '../legal.module.css';
import { getTranslations } from 'next-intl/server';
import { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { SEO_ROUTES, buildPageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'refund' });

    return buildPageMetadata({
        locale,
        route: SEO_ROUTES.refund,
        title: `${t('title')} | VRadar`,
        description: t('summary'),
    });
}

export default function ReembolsoPage() {
    const t = useTranslations('refund');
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

                    <div className={styles.highlight}>
                        <p><strong>{t('summary')}</strong></p>
                    </div>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('guarantee.title')}</h2>
                        <p className={styles.text}>{t('guarantee.text')}</p>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('eligibility.title')}</h2>
                        <p className={styles.text}>{t('eligibility.text')}</p>
                        <ul className={styles.list}>
                            {(t.raw('eligibility.items') as string[]).map((item, i) => (
                                <li key={i}>{item}</li>
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('process.title')}</h2>
                        <p className={styles.text}>{t('process.text')}</p>
                        <ul className={styles.list}>
                            {(t.raw('process.steps') as string[]).map((step, i) => (
                                <li key={i}>{step}</li>
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('timeline.title')}</h2>
                        <p className={styles.text}>{t('timeline.text')}</p>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('exceptions.title')}</h2>
                        <p className={styles.text}>{t('exceptions.text')}</p>
                        <ul className={styles.list}>
                            {(t.raw('exceptions.items') as string[]).map((item, i) => (
                                <li key={i}>{item}</li>
                            ))}
                        </ul>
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
