import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import VideosClient from './VideosClient';
import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo';

interface VideosPageParams {
    params: Promise<{ locale: string }>;
}

// Authenticated upload dashboard: private, never indexed.
export async function generateMetadata(): Promise<Metadata> {
    return buildNoIndexMetadata();
}

// /[locale]/campeonato/videos — leader's video upload dashboard.
// Server component: only checks authentication and delegates the UI to a client component.
export default async function VideosPage({ params }: VideosPageParams) {
    const { locale: rawLocale } = await params;
    const locale = rawLocale === 'en' ? 'en' : 'pt';
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    const payload = token ? verifyToken(token) : null;
    if (!payload) redirect(`/${locale}/login?redirect=/${locale}/campeonato/videos`);

    return (
        <>
            <Header />
            <main id="main-content">
                <VideosClient locale={locale} />
            </main>
            <Footer />
        </>
    );
}
