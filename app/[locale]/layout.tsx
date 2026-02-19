import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { locales } from '@/i18n/request';
import VLibras from '@/components/VLibras';

export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
    children,
    params
}: {
    children: React.ReactNode;
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;

    if (!locales.includes(locale as typeof locales[number])) {
        notFound();
    }

    const messages = await getMessages();

    return (
        <html lang={locale}>
            <head>
                <link rel="icon" href="/favicon.ico" sizes="any" />
                <link rel="icon" href="/favicon.png" type="image/png" sizes="256x256" />
                <link rel="apple-touch-icon" href="/favicon.png" />
                <meta name="apple-mobile-web-app-title" content="VRadar" />
                <meta name="application-name" content="VRadar" />
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link rel="dns-prefetch" href="https://www.youtube.com" />
                <link rel="preload" href="/images/Logotipo sem fundo Vradar.png" as="image" />
            </head>
            <body>
                <a href="#main-content" className="skip-link">
                    {locale === 'pt' ? 'Pular para conteúdo principal' : 'Skip to main content'}
                </a>
                <NextIntlClientProvider messages={messages}>
                    {children}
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
                            },
                            "aggregateRating": {
                                "@type": "AggregateRating",
                                "ratingValue": "4.9",
                                "ratingCount": "5000"
                            }
                        })
                    }}
                />
            </body>
        </html>
    );
}
