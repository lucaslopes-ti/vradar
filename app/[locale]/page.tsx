import Header from '@/components/Header';
import Hero from '@/components/Hero';
import Features from '@/components/Features';
import HowItWorks from '@/components/HowItWorks';
import Pricing from '@/components/Pricing';
import FAQ from '@/components/FAQ';
import CTA from '@/components/CTA';
import ContactForm from '@/components/ContactForm';
import Footer from '@/components/Footer';

export default function Home() {
    return (
        <>
            <Header />
            <main id="main-content">
                <Hero />
                <Features />
                <HowItWorks />
                <Pricing />
                <FAQ />
                <CTA />
                <ContactForm />
            </main>
            <Footer />
        </>
    );
}
