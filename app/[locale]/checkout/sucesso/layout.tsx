import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo';

// Post-checkout confirmation: session-specific, never indexed.
export async function generateMetadata(): Promise<Metadata> {
    return buildNoIndexMetadata();
}

export default function CheckoutSuccessLayout({ children }: { children: React.ReactNode }) {
    return children;
}
