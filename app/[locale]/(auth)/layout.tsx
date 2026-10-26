import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo';

// Auth screens are client components, so they cannot export metadata themselves.
// This layout marks the whole (auth) route group as non-indexable.
export async function generateMetadata(): Promise<Metadata> {
    return buildNoIndexMetadata();
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
    return children;
}
