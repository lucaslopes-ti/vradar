'use client';

import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { useScrollAnimation } from './useScrollAnimation';
import styles from './Pricing.module.css';

export default function Pricing() {
    const t = useTranslations('pricing');
    const locale = useLocale();
    const [sectionRef, isVisible] = useScrollAnimation<HTMLElement>({ threshold: 0.1 });

    const isBR = locale === 'pt';
    const currency = isBR ? 'R$' : '$';
    const originalPrice = isBR ? '99' : null;
    const promoPrice = isBR ? '79' : '20';

    const features = t.raw('lifetime.features') as string[];

    return (
        <section
            id="pricing"
            ref={sectionRef}
            data-home-section
            className={`${styles.pricing} ${isVisible ? styles.visible : ''}`}
        >
            <div className={styles.inner}>
                <div className={styles.header} data-home-reveal="header">
                    <p className="hud-eyebrow">{t('eyebrow')}</p>
                    <h2 className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <div className={styles.card} data-home-reveal="item">
                    <div className={styles.popularBadge}>{t('popular')}</div>

                    {isBR && (
                        <div className={styles.promoBadge}>
                            <span aria-hidden="true">🔥</span> {t('promoBadge')}
                        </div>
                    )}

                    <h3 className={styles.planTitle}>{t('lifetime.title')}</h3>
                    <p className={styles.planDescription}>{t('lifetime.description')}</p>

                    <div className={styles.priceWrapper}>
                        {originalPrice && (
                            <div className={styles.originalPrice}>
                                <span className={styles.currency}>{currency}</span>
                                {originalPrice}
                            </div>
                        )}
                        <div className={styles.price} aria-label={`${currency} ${promoPrice}`}>
                            <span className={styles.currency}>{currency}</span>
                            <span
                                aria-hidden="true"
                                data-home-scramble={promoPrice}
                            >
                                {promoPrice}
                            </span>
                        </div>
                        <p className={styles.priceNote}>
                            {isBR ? 'Pagamento único' : 'One-time payment'}
                        </p>
                    </div>

                    <ul className={styles.features}>
                        {features.map((feature, index) => (
                            <li key={index} className={styles.feature}>
                                <svg className={styles.checkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                                    <path d="M20 6L9 17l-5-5" />
                                </svg>
                                {feature}
                            </li>
                        ))}
                    </ul>

                    <Link href={`/${locale}/registro`} className={styles.ctaButton}>
                        {t('lifetime.cta')}
                    </Link>
                    <Link href={`/${locale}/registro`} className={styles.trialLink}>
                        {t('trialLink')}
                    </Link>
                </div>

                <div className={styles.guarantee} data-home-reveal="item">
                    <svg className={styles.shieldIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    {t('guarantee')}
                </div>
            </div>
        </section>
    );
}
