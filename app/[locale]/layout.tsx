import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from "next/font/google";
import { locales } from '@/i18n/request';
import VLibras from '@/components/VLibras';
import SupportChatbot from '@/components/SupportChatbot';
import { ogImage, SITE_NAME, absoluteUrl, normalizeLocale, SEO_ROUTES } from '@/lib/seo';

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

// Site-wide fallback metadata only. Route-specific values (canonical, hreflang,
// OG url) live in each page's generateMetadata — a layout canonical is inherited
// by every child and points all of them at the home page, which is not valid.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'metadata' });
    const normalized = normalizeLocale(locale);

    return {
        title: t('title'),
        description: t('description'),
        keywords: t('keywords').split(',').map((k) => k.trim()),
        openGraph: {
            title: t('ogTitle'),
            description: t('ogDescription'),
            type: "website",
            locale: normalized === 'pt' ? 'pt_BR' : 'en_US',
            alternateLocale: normalized === 'pt' ? ['en_US'] : ['pt_BR'],
            siteName: SITE_NAME,
            url: absoluteUrl(SEO_ROUTES.home, normalized),
            images: [ogImage(normalized)],
        },
        twitter: {
            card: "summary",
            title: t('twitterTitle'),
            description: t('twitterDescription'),
            images: [ogImage(normalized).url],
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
            </head>
            <body suppressHydrationWarning>
                <a href="#main-content" className="skip-link">
                    {locale === 'pt' ? 'Pular para conteúdo principal' : 'Skip to main content'}
                </a>
                <NextIntlClientProvider messages={messages}>
                    {children}
                    <SupportChatbot />
                </NextIntlClientProvider>
                <VLibras />
            </body>
        </html>
    );
}
