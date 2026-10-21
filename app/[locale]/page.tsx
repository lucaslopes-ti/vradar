import Header from '@/components/Header';
import Hero from '@/components/Hero';
import DemoVideo from '@/components/DemoVideo';
import DeafFirst from '@/components/DeafFirst';
import Features from '@/components/Features';
import SupportedGames from '@/components/SupportedGames';
import HowItWorks from '@/components/HowItWorks';
import Pricing from '@/components/Pricing';
import Testimonials from '@/components/Testimonials';
import FaqSection from '@/components/FAQ';
import CtaSection from '@/components/CTA';
import ContactForm from '@/components/ContactForm';
import Footer from '@/components/Footer';
import TrialPopup from '@/components/TrialPopup';
import HomeScrollMotion from '@/components/home/HomeScrollMotion';
import { getTranslations } from 'next-intl/server';
import { Metadata } from 'next';

const faqKeys = ['q1', 'q2', 'q3', 'q4', 'q5'] as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'metadata' });

    return {
        title: t('title'),
        description: t('description'),
    };
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const tFaq = await getTranslations({ locale, namespace: 'faq' });

    const faqJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqKeys.map((key) => ({
            '@type': 'Question',
            name: tFaq(`items.${key}.question`),
            acceptedAnswer: {
                '@type': 'Answer',
                text: tFaq(`items.${key}.answer`),
            },
        })),
    };

    return (
        <>
            <Header />
            <HomeScrollMotion>
                <Hero />
                <DemoVideo />
                <DeafFirst />
                <Features />
                <SupportedGames />
                <HowItWorks />
                <Pricing />
                <Testimonials />
                <FaqSection />
                <CtaSection />
                <ContactForm />
            </HomeScrollMotion>
            <Footer />
            <TrialPopup />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
            />
        </>
    );
}
