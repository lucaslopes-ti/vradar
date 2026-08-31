'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

interface HomeScrollMotionProps {
    children: ReactNode;
}

export default function HomeScrollMotion({ children }: HomeScrollMotionProps) {
    const rootRef = useRef<HTMLElement>(null);

    useLayoutEffect(() => {
        gsap.registerPlugin(ScrambleTextPlugin, ScrollTrigger);

        const root = rootRef.current;
        if (!root) return;

        const media = gsap.matchMedia();
        const context = gsap.context(() => {
            media.add('(prefers-reduced-motion: no-preference)', () => {
                const sections = gsap.utils.toArray<HTMLElement>('[data-home-section]', root);

                sections.forEach((section) => {
                    const header = section.querySelector<HTMLElement>('[data-home-reveal="header"]');
                    const items = gsap.utils.toArray<HTMLElement>('[data-home-reveal="item"]', section);
                    const metric = section.querySelector<HTMLElement>('[data-home-scramble]');
                    const timeline = gsap.timeline({
                        defaults: { duration: 0.65, ease: 'power2.out' },
                        scrollTrigger: {
                            trigger: section,
                            start: 'top 78%',
                            once: true,
                        },
                    });

                    if (header) {
                        timeline.from(header, { autoAlpha: 0, y: 20 });
                    }

                    if (items.length) {
                        timeline.from(items, { autoAlpha: 0, y: 18, stagger: 0.07 }, header ? '-=0.35' : 0);
                    }

                    if (metric) {
                        const finalValue = metric.dataset.homeScramble ?? metric.textContent ?? '';
                        timeline.fromTo(metric, {
                            textContent: finalValue.replace(/./g, '0'),
                        }, {
                            duration: 0.8,
                            ease: 'none',
                            scrambleText: {
                                chars: '0123456789',
                                speed: 0.35,
                                text: finalValue,
                            },
                        }, '-=0.35');
                    }

                    timeline.set([...(header ? [header] : []), ...items, ...(metric ? [metric] : [])], {
                        clearProps: 'opacity,visibility,transform',
                    });
                });
            });
        }, root);

        return () => {
            media.revert();
            context.revert();
        };
    }, []);

    return (
        <main ref={rootRef} id="main-content" data-homepage>
            {children}
        </main>
    );
}
