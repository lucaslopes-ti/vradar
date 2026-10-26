import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo';

// Protected registration form (rewritten from /torneio-valorant/inscrever and
// /en/valorant-tournament/register): never indexed.
export async function generateMetadata(): Promise<Metadata> {
    return buildNoIndexMetadata();
}

export default function TournamentRegisterLayout({ children }: { children: React.ReactNode }) {
    return children;
}
