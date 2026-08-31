import Header from '@/components/Header';
import Hero from '@/components/Hero';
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

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'metadata' });

    return {
        title: t('title'),
        description: t('description'),
    };
}

export default function Home() {
    return (
        <>
            <Header />
            <HomeScrollMotion>
                <Hero />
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
        </>
    );
}
