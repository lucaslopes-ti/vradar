import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

/**
 * Disallow only the API and internal duplicate/alias paths.
 *
 * Pages that render `noindex` (auth, member, admin, checkout, tournament
 * registration/success/videos) must stay crawlable: a crawler has to fetch the
 * document to read the <meta name="robots" content="noindex"> directive.
 * Blocking them in robots.txt would keep them eligible for "indexed though
 * blocked" style results instead of removing them.
 */
const DISALLOW = [
    '/api/',
    // Legacy internal tournament paths (301 to the public aliases).
    '/campeonato',
    '/en/campeonato',
    // PT-prefixed mirror of the default locale (redirects to the prefix-less URL).
    '/pt/',
];

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: '*',
            allow: '/',
            disallow: DISALLOW,
        },
        host: SITE_URL,
        sitemap: `${SITE_URL}/sitemap.xml`,
    };
}
