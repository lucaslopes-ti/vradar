import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo';

// Member area: authenticated app surface, never indexed.
export async function generateMetadata(): Promise<Metadata> {
    return buildNoIndexMetadata();
}

export default function MemberLayout({ children }: { children: React.ReactNode }) {
    return children;
}
