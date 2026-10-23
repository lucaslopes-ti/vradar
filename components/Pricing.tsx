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
    const steps = t.raw('steps') as Array<{ title: string; text: string }>;

    return (
        <section
            id="pricing"
            ref={sectionRef}
            data-home-section
            className={`${styles.pricing} ${isVisible ? styles.visible : ''}`}
        >
            <div className={styles.inner}>
                <div className={styles.header} data-home-reveal="header">
                    <h2 className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <div className={styles.card} data-home-reveal="item">
                    {isBR && (
                        <p className={styles.promoBadge}>{t('promoBadge')}</p>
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
                            {t('oneTime')}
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

                <div className={styles.terms} data-home-reveal="item">
                    <ol className={styles.steps}>
                        {steps.map((step, index) => (
                            <li key={step.title} className={styles.step}>
                                <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span>
                                <div>
                                    <h3 className={styles.stepTitle}>{step.title}</h3>
                                    <p className={styles.stepText}>{step.text}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                    <p className={styles.requirements}>{t('requirements')}</p>
                </div>
            </div>
        </section>
    );
}
