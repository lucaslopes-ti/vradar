'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';

interface DownloadCountProps {
    className?: string;
    label: string;
}

export default function DownloadCount({ className, label }: DownloadCountProps) {
    const locale = useLocale();
    const [count, setCount] = useState<number | null>(null);

    useEffect(() => {
        fetch('/api/download-count')
            .then(res => res.json())
            .then(data => setCount(data.count ?? 0))
            .catch(console.error);
    }, []);

    if (count === null || count <= 0) {
        return null;
    }

    return (
        <p className={className}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <strong>{count.toLocaleString(locale === 'pt' ? 'pt-BR' : 'en-US')}</strong> {label}
        </p>
    );
}
