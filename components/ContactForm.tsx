'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useScrollAnimation } from './useScrollAnimation';
import styles from './ContactForm.module.css';

export default function ContactForm() {
    const t = useTranslations('contact');
    const [sectionRef, isVisible] = useScrollAnimation<HTMLElement>({ threshold: 0.1 });
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        message: ''
    });
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setStatus('loading');

        try {
            const response = await fetch('/api/send', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData),
            });

            if (response.ok) {
                setStatus('success');
                setFormData({ name: '', email: '', message: '' });
            } else {
                setStatus('error');
            }
        } catch (error) {
            setStatus('error');
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    return (
        <section
            ref={sectionRef}
            className={`${styles.contactSection} ${isVisible ? styles.visible : ''}`}
            id="contact"
        >
            <div className={styles.container}>
                <div className={styles.intro}>
                    <h2 className={styles.title}>{t('title')}</h2>
                    <p className={styles.subtitle}>{t('subtitle')}</p>
                    <dl className={styles.channels}>
                        <div className={styles.channel}>
                            <dt>{t('chat')}</dt>
                            <dd>{t('chatNote')}</dd>
                        </div>
                        <div className={styles.channel}>
                            <dt>{t('emailLabel')}</dt>
                            <dd>
                                <a href="mailto:vradar.oficial@gmail.com" className={styles.mail}>vradar.oficial@gmail.com</a>
                            </dd>
                        </div>
                    </dl>
                </div>
                <form onSubmit={handleSubmit} className={styles.form}>
                    <div className={styles.inputGroup}>
                        <label htmlFor="name" className={styles.label}>{t('name')}</label>
                        <input
                            type="text"
                            id="name"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            required
                            className={styles.input}
                            placeholder={t('namePlaceholder')}
                        />
                    </div>

                    <div className={styles.inputGroup}>
                        <label htmlFor="email" className={styles.label}>{t('email')}</label>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            required
                            className={styles.input}
                            placeholder={t('emailPlaceholder')}
                        />
                    </div>

                    <div className={styles.inputGroup}>
                        <label htmlFor="message" className={styles.label}>{t('message')}</label>
                        <textarea
                            id="message"
                            name="message"
                            value={formData.message}
                            onChange={handleChange}
                            required
                            className={styles.textarea}
                            placeholder={t('messagePlaceholder')}
                            rows={4}
                        />
                    </div>

                    <button
                        type="submit"
                        className={styles.submitButton}
                        disabled={status === 'loading'}
                    >
                        {status === 'loading' ? t('sending') : t('submit')}
                    </button>

                    {status === 'success' && (
                        <p className={styles.successMessage} role="status">{t('success')}</p>
                    )}
                    {status === 'error' && (
                        <p className={styles.errorMessage} role="alert">{t('error')}</p>
                    )}
                </form>
            </div>
        </section>
    );
}
