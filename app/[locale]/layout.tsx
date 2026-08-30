import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from "next/font/google";
import { locales } from '@/i18n/request';
import VLibras from '@/components/VLibras';
import SupportChatbot from '@/components/SupportChatbot';

const geistSans = Geist({
    subsets: ["latin"],
    variable: "--font-geist-sans",
    display: "swap",
});

const geistMono = Geist_Mono({
    subsets: ["latin"],
    variable: "--font-geist-mono",
    display: "swap",
});

export const viewport: Viewport = {
    themeColor: '#101010',
};

export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'metadata' });

    return {
        title: t('title'),
        description: t('description'),
        keywords: t('keywords').split(',').map((k) => k.trim()),
        metadataBase: new URL('https://vradar.com.br'),
        alternates: {
            canonical: `https://www.vradar.com.br/${locale}`,
            languages: {
                'en': 'https://www.vradar.com.br/en',
                'pt': 'https://www.vradar.com.br/pt',
            },
        },
        openGraph: {
            title: t('ogTitle'),
            description: t('ogDescription'),
            type: "website",
            locale: locale === 'pt' ? 'pt_BR' : 'en_US',
            siteName: "VRadar",
            url: `https://www.vradar.com.br/${locale}`,
            images: [
                {
                    url: 'https://www.vradar.com.br/images/og-image.png',
                    width: 1200,
                    height: 630,
                    alt: 'VRadar - Visual Accessibility for Deaf Gamers',
                },
            ],
        },
        twitter: {
            card: "summary_large_image",
            title: t('twitterTitle'),
            description: t('twitterDescription'),
            images: ['https://www.vradar.com.br/images/og-image.png'],
        },
        robots: {
            index: true,
            follow: true,
            googleBot: {
                index: true,
                follow: true,
            },
        },
    };
}

export default async function LocaleLayout({
    children,
    params
}: Readonly<{
    children: React.ReactNode;
    params: Promise<{ locale: string }>;
}>) {
    const { locale } = await params;

    if (!locales.includes(locale as typeof locales[number])) {
        notFound();
    }

    const messages = await getMessages();

    return (
        <html lang={locale} className={`${geistSans.variable} ${geistMono.variable} ${geistSans.className}`}>
            <head>
                <link rel="icon" href="/favicon.ico" sizes="any" />
                <link rel="icon" href="/favicon.png" type="image/png" sizes="256x256" />
                <link rel="apple-touch-icon" href="/favicon.png" />
                <meta name="apple-mobile-web-app-title" content="VRadar" />
                <meta name="application-name" content="VRadar" />
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link rel="dns-prefetch" href="https://www.youtube.com" />
                <link rel="preload" href="/images/logo-vradar.png" as="image" />
            </head>
            <body suppressHydrationWarning>
                <a href="#main-content" className="skip-link">
                    {locale === 'pt' ? 'Pular para conteúdo principal' : 'Skip to main content'}
                </a>
                <NextIntlClientProvider messages={messages}>
                    {children}
                    <SupportChatbot />
                </NextIntlClientProvider>
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify({
                            "@context": "https://schema.org",
                            "@type": "SoftwareApplication",
                            "name": "VRadar",
                            "description": "Ferramenta de acessibilidade visual para jogadores surdos em jogos FPS",
                            "url": "https://vradar.com.br",
                            "applicationCategory": "GameApplication",
                            "offers": {
                                "@type": "Offer",
                                "price": "79",
                                "priceCurrency": "BRL"
                            }
                        })
                    }}
                />
                <VLibras />
            </body>
        </html>
    );
}
