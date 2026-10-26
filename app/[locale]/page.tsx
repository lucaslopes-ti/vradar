import Header from '@/components/Header';
import Hero from '@/components/Hero';
import Features from '@/components/Features';
import SupportedGames from '@/components/SupportedGames';
import Pricing from '@/components/Pricing';
import CtaSection from '@/components/CTA';
import Footer from '@/components/Footer';
import TrialPopup from '@/components/TrialPopup';
import HomeScrollMotion from '@/components/home/HomeScrollMotion';
import { getTranslations } from 'next-intl/server';
import { Metadata } from 'next';
import {
    SEO_ROUTES,
    buildPageMetadata,
    buildSoftwareApplicationSchema,
} from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'metadata' });

    return buildPageMetadata({
        locale,
        route: SEO_ROUTES.home,
        title: t('title'),
        description: t('description'),
        ogTitle: t('ogTitle'),
        ogDescription: t('ogDescription'),
        twitterTitle: t('twitterTitle'),
        twitterDescription: t('twitterDescription'),
    });
}

// Kept short on purpose: many deaf players read Portuguese as a second
// language (after Libras), so the home page shows the video, the goal and
// the offer, and lets visuals do the rest of the explaining.
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'metadata' });
    // Structured data is home-only on purpose: rendering it from a layout would
    // claim the SoftwareApplication entity on every route.
    const softwareApplication = buildSoftwareApplicationSchema({
        locale,
        description: t('description'),
    });

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(softwareApplication).replace(/</g, '\\u003c'),
                }}
            />
            <Header />
            <HomeScrollMotion>
                <Hero />
                <Features />
                <SupportedGames />
                <Pricing />
                <CtaSection />
            </HomeScrollMotion>
            <Footer />
            <TrialPopup />
        </>
    );
}
