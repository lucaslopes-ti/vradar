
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
    const t = await getTranslations({ locale, namespace: 'privacy' });

    return buildPageMetadata({
        locale,
        route: SEO_ROUTES.privacy,
        title: `${t('title')} | VRadar`,
        description: truncateDescription(t('intro.text')),
    });
}

export default function PrivacidadePage() {
    const t = useTranslations('privacy');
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
                        <h2 className={styles.sectionTitle}>{t('intro.title')}</h2>
                        <p className={styles.text}>{t('intro.text')}</p>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('dataCollected.title')}</h2>
                        <p className={styles.text}>{t('dataCollected.text')}</p>
                        <ul className={styles.list}>
                            {(t.raw('dataCollected.items') as string[]).map((item, i) => (
                                <li key={i}>{item}</li>
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('usage.title')}</h2>
                        <p className={styles.text}>{t('usage.text')}</p>
                        <ul className={styles.list}>
                            {(t.raw('usage.items') as string[]).map((item, i) => (
                                <li key={i}>{item}</li>
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('sharing.title')}</h2>
                        <p className={styles.text}>{t('sharing.text')}</p>
                        <ul className={styles.list}>
                            {(t.raw('sharing.items') as string[]).map((item, i) => (
                                <li key={i}>{item}</li>
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('security.title')}</h2>
                        <p className={styles.text}>{t('security.text')}</p>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('rights.title')}</h2>
                        <p className={styles.text}>{t('rights.text')}</p>
                        <ul className={styles.list}>
                            {(t.raw('rights.items') as string[]).map((item, i) => (
                                <li key={i}>{item}</li>
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('cookies.title')}</h2>
                        <p className={styles.text}>{t('cookies.text')}</p>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('cupVideos.title')}</h2>
                        <p className={styles.text}>{t('cupVideos.text')}</p>
                        <ul className={styles.list}>
                            {(t.raw('cupVideos.items') as string[]).map((item, i) => (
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
