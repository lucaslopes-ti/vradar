import { MetadataRoute } from 'next';
import { locales } from '@/i18n/request';

export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = 'https://vradar.com.br';

    // Championship routes use the SEO-friendly URLs (rewritten internally to /campeonato/*)
    const championshipRoutes: Record<string, string[]> = {
        pt: ['/torneio-valorant', '/torneio-valorant/inscrever', '/torneio-valorant/times'],
        en: ['/valorant-tournament', '/valorant-tournament/register', '/valorant-tournament/teams'],
    };

    const baseStaticRoutes = [
        '',
        '/login',
        '/registro',
        '/redefinir-senha',
        '/recuperar-senha',
        '/tutorial',
        '/download',
        '/termos',
        '/privacidade',
        '/reembolso',
    ];

    const sitemapEntries: MetadataRoute.Sitemap = [];

    for (const route of baseStaticRoutes) {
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

    // Championship routes are locale-specific (different path per language)
    for (const [locale, routes] of Object.entries(championshipRoutes)) {
        for (const route of routes) {
            const url = `${baseUrl}/${locale}${route}`;
            sitemapEntries.push({
                url,
                lastModified: new Date(),
                changeFrequency: 'weekly',
                priority: 0.9,
            });
        }
    }

    return sitemapEntries;
}
