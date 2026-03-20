'use client';

import { useEffect, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import styles from '../../(auth)/auth.module.css';

export default function CheckoutSuccessPage() {
    const t = useTranslations('checkout');
    const locale = useLocale();
    const searchParams = useSearchParams();
    const sessionId = searchParams.get('session_id');
    const [loading, setLoading] = useState(true);
    const [paymentConfirmed, setPaymentConfirmed] = useState(false);

    useEffect(() => {
        // Verify payment with Stripe directly (fallback if webhook didn't fire)
        async function verifyPayment() {
            if (sessionId) {
                try {
                    const res = await fetch('/api/verify-payment', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ session_id: sessionId }),
                    });
                    const data = await res.json();
                    if (data.status === 'success' && data.paid) {
                        setPaymentConfirmed(true);
                    }
                } catch (error) {
                    console.error('Payment verification error:', error);
                }
            }
            setLoading(false);
        }

        verifyPayment();
    }, [sessionId]);

    return (
        <div className={styles.memberContainer}>
            <header className={styles.memberHeader}>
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

            <div className={styles.downloadCard}>
                <svg className={styles.downloadIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: loading ? undefined : paymentConfirmed ? '#22c55e' : '#ef4444' }}>
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                </svg>

                <h1 className={styles.downloadTitle}>
                    {loading ? t('processing') : paymentConfirmed ? t('successTitle') : 'Pagamento não confirmado'}
                </h1>
                <p className={styles.downloadDescription}>
                    {loading ? t('processingDescription') : paymentConfirmed ? t('successDescription') : 'Houve um problema ao verificar seu pagamento. Tente novamente ou entre em contato.'}
                </p>

                {!loading && paymentConfirmed && (
                    <Link href={`/${locale}/member`} className={styles.downloadButton}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        {t('goToDownload')}
                    </Link>
                )}
            </div>
        </div>
    );
}
