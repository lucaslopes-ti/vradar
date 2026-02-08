import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { locales } from '@/i18n/request';
import Script from 'next/script';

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
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
            </head>
            <body>
                <NextIntlClientProvider messages={messages}>
                    {children}
                </NextIntlClientProvider>

                {/* VLibras - Tradutor de Libras */}
                <div vw="true" className="enabled">
                    <div vw-access-button="true" className="active" />
                    <div vw-plugin-wrapper="true">
                        <div className="vw-plugin-top-wrapper" />
                    </div>
                </div>
                <Script
                    src="https://vlibras.gov.br/app/vlibras-plugin.js"
                    strategy="lazyOnload"
                    onLoad={() => {
                        // @ts-expect-error - VLibras global
                        new window.VLibras.Widget('https://vlibras.gov.br/app');
                    }}
                />
            </body>
        </html>
    );
}
