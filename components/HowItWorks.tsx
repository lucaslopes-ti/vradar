'use client';

import { useLayoutEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import styles from './HowItWorks.module.css';

export default function HowItWorks() {
    const t = useTranslations('howItWorks');
    const sectionRef = useRef<HTMLElement>(null);
    const stepsRef = useRef<Array<HTMLDivElement | null>>([]);

    const steps = [
        { number: 1, key: 'step1' },
        { number: 2, key: 'step2' },
        { number: 3, key: 'step3' },
    ];

    useLayoutEffect(() => {
        gsap.registerPlugin(ScrollTrigger);

        const section = sectionRef.current;
        const stepElements = stepsRef.current.filter((step): step is HTMLDivElement => Boolean(step));
        if (!section || stepElements.length < 2) return;

        const media = gsap.matchMedia();
        const context = gsap.context(() => {
            media.add('(min-width: 1025px) and (prefers-reduced-motion: no-preference)', () => {
                section.classList.add(styles.motionReady);
                gsap.set(stepElements, { opacity: 0, y: 36 });
                gsap.set(stepElements[0], { opacity: 1, y: 0 });

                const timeline = gsap.timeline({
                    defaults: { duration: 0.7, ease: 'none' },
                    scrollTrigger: {
                        trigger: section,
                        start: 'top top',
                        end: () => `+=${window.innerHeight * 2.2}`,
                        pin: true,
                        scrub: 0.65,
                        anticipatePin: 1,
                        invalidateOnRefresh: true,
                    },
                });

                stepElements.forEach((step, index) => {
                    if (index === 0) return;
                    const previousStep = stepElements[index - 1];
                    const position = index - 0.15;

                    timeline
                        .to(previousStep, { opacity: 0, y: -28 }, position)
                        .to(step, { opacity: 1, y: 0 }, position);
                });

                return () => section.classList.remove(styles.motionReady);
            });
        }, section);

        return () => {
            media.revert();
            context.revert();
        };
    }, []);

    return (
        <section
            id="how-it-works"
            ref={sectionRef}
            className={styles.howItWorks}
        >
            <div className={styles.inner}>
                <div className={styles.header}>
                    <h2 className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                </div>

                <div className={styles.steps}>
                    {steps.map(({ number, key }, index) => (
                        <div
                            key={key}
                            ref={(element) => { stepsRef.current[index] = element; }}
                            className={styles.step}
                            style={{ animationDelay: `${index * 0.15}s` }}
                        >
                            <div className={styles.stepNumber}>{number}</div>
                            <h3 className={styles.stepTitle}>{t(`steps.${key}.title`)}</h3>
                            <p className={styles.stepDescription}>{t(`steps.${key}.description`)}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
