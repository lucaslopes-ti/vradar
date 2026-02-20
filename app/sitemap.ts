import { MetadataRoute } from 'next';
import { locales } from '@/i18n/request';

export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = 'https://vradar.com.br';

    const staticRoutes = [
        '',
        '/login',
        '/registro',
        '/redefinir-senha',
        '/esqueci-senha',
        '/tutorial',
        '/termos',
        '/privacidade',
        '/reembolso',
    ];

    const sitemapEntries: MetadataRoute.Sitemap = [];

    // Loop through all static routes and create a sitemap entry for them under each locale
    for (const route of staticRoutes) {
        for (const locale of locales) {
            const path = `/${locale}${route}`;
            const url = `${baseUrl}${path}`;

            sitemapEntries.push({
                url,
                lastModified: new Date(),
                changeFrequency: route === '' ? 'daily' : 'monthly',
                priority: route === '' ? 1 : 0.8,
            });
        }
    }

    return sitemapEntries;
}
