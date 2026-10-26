
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import styles from '../(legal)/legal.module.css';
import { getTranslations } from 'next-intl/server';
import { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { SEO_ROUTES, buildPageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'tutorial' });

    return buildPageMetadata({
        locale,
        route: SEO_ROUTES.tutorial,
        // The translated title already carries the brand ("… – VRadar").
        title: t('title'),
        description: t('subtitle'),
    });
}

export default function TutorialPage() {
    const t = useTranslations('tutorial');
    const termsT = useTranslations('terms');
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
                    <p className={styles.lastUpdated}>{t('subtitle')}</p>

                    <div className={styles.section} style={{ margin: '2rem 0', padding: '56.25% 0 0 0', position: 'relative' }}>
                        <iframe
                            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)' }}
                            src="https://www.youtube.com/embed/S_23O-jI65k?rel=0&modestbranding=1&cc_load_policy=1"
                            title={t('title')}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                            allowFullScreen
                            loading="lazy"
                        />
                    </div>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('step1.title')}</h2>
                        <ul className={styles.list}>
                            {(t.raw('step1.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('step2.title')}</h2>
                        <ul className={styles.list}>
                            {(t.raw('step2.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('step3.title')}</h2>
                        <p className={styles.text}>{t('step3.subtitle')}</p>
                        <ul className={styles.list}>
                            {(t.raw('step3.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('step4.title')}</h2>
                        <ul className={styles.list}>
                            {(t.raw('step4.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>

                        <h3 style={{ marginTop: '1.5rem', marginBottom: '1rem', color: '#fff', fontSize: '1.2rem', fontWeight: 600 }}>{t('step4.playback.title')}</h3>
                        <ul className={styles.list}>
                            {(t.raw('step4.playback.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>

                        <h3 style={{ marginTop: '1.5rem', marginBottom: '1rem', color: '#fff', fontSize: '1.2rem', fontWeight: 600 }}>{t('step4.recording.title')}</h3>
                        <ul className={styles.list}>
                            {(t.raw('step4.recording.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('step5.title')}</h2>

                        <h3 style={{ marginTop: '1.5rem', marginBottom: '1rem', color: '#fff', fontSize: '1.2rem', fontWeight: 600 }}>{t('step5.cableInput.title')}</h3>
                        <ul className={styles.list}>
                            {(t.raw('step5.cableInput.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>

                        <h3 style={{ marginTop: '1.5rem', marginBottom: '1rem', color: '#fff', fontSize: '1.2rem', fontWeight: 600 }}>{t('step5.cableOutput.title')}</h3>
                        <ul className={styles.list}>
                            {(t.raw('step5.cableOutput.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('step6.title')}</h2>
                        <ul className={styles.list}>
                            {(t.raw('step6.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('step7.title')}</h2>
                        <p className={styles.text}>{t('step7.subtitle')}</p>
                        <ul className={styles.list}>
                            {(t.raw('step7.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>
                    </section>

                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>{t('step8.title')}</h2>
                        <ul className={styles.list}>
                            {(t.raw('step8.items') as string[]).map((item, i) => (
                                <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                            ))}
                        </ul>
                    </section>

                    <div className={styles.contactInfo}>
                        <h3 style={{ color: '#fff', fontSize: '1.5rem', marginBottom: '1rem', fontWeight: 600 }}>{t('conclusion.title')}</h3>
                        <p>{t('conclusion.text')}</p>
                    </div>

                    <Link href={`/${locale}`} className={styles.backLink}>
                        <svg className={styles.backIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M19 12H5M12 19l-7-7 7-7" />
                        </svg>
                        {termsT('back')}
                    </Link>
                </div>
            </main>
            <Footer />
        </>
    );
}
