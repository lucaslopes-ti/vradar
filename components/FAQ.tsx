'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useScrollAnimation } from './useScrollAnimation';
import styles from './FAQ.module.css';

const faqKeys = ['q1', 'q2', 'q3', 'q4', 'q5'] as const;

export default function FAQ() {
    const t = useTranslations('faq');
    const [openIndex, setOpenIndex] = useState<number | null>(null);
    const [sectionRef, isVisible] = useScrollAnimation<HTMLElement>({ threshold: 0.1 });

    return (
        <section
            id="faq"
            ref={sectionRef}
            className={`${styles.faq} ${isVisible ? styles.visible : ''}`}
        >
            <div className={styles.inner}>
                <div className={styles.header}>
                    <p className="hud-eyebrow">{t('eyebrow')}</p>
                    <h2 className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <div className={styles.items}>
                    {faqKeys.map((key, index) => (
                        <div
                            key={key}
                            className={`${styles.item} ${openIndex === index ? styles.itemOpen : ''}`}
                            style={{ animationDelay: `${index * 0.08}s` }}
                        >
                            <button
                                type="button"
                                id={`faq-question-${key}`}
                                className={styles.question}
                                aria-expanded={openIndex === index}
                                aria-controls={`faq-answer-${key}`}
                                onClick={() => setOpenIndex(openIndex === index ? null : index)}
                            >
                                {t(`items.${key}.question`)}
                                <svg
                                    className={`${styles.icon} ${openIndex === index ? styles.iconOpen : ''}`}
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    aria-hidden="true"
                                >
                                    <path d="M6 9l6 6 6-6" />
                                </svg>
                            </button>
                            <div
                                id={`faq-answer-${key}`}
                                role="region"
                                aria-labelledby={`faq-question-${key}`}
                                className={`${styles.answer} ${openIndex === index ? styles.answerOpen : ''}`}
                                inert={openIndex !== index}
                            >
                                <p className={styles.answerContent}>{t(`items.${key}.answer`)}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
