import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo';

// Admin area (including the admin login screen): never indexed.
export async function generateMetadata(): Promise<Metadata> {
    return buildNoIndexMetadata();
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    return children;
}
