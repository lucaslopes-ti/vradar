import { readFileSync } from 'fs';
import { join } from 'path';

import sitemap from '@/app/sitemap';
import robots from '@/app/robots';
import pt from '@/messages/pt.json';
import en from '@/messages/en.json';
import {
    INDEXABLE_ROUTES,
    OG_IMAGE_ALT,
    OG_IMAGE_HEIGHT,
    OG_IMAGE_PATH,
    OG_IMAGE_WIDTH,
    SEO_ROUTES,
    SEO_LOCALES,
    absoluteAssetUrl,
    absoluteUrl,
    buildNoIndexMetadata,
    buildPageMetadata,
    buildSoftwareApplicationSchema,
    languageAlternates,
    localizedPath,
    ogImage,
    truncateDescription,
} from '@/lib/seo';

const WWW = 'https://www.vradar.com.br';

/** Path portion of a canonical URL, '' for the site root. */
function pathOf(url: string): string {
    return url.replace(WWW, '');
}

describe('lib/seo canonical URLs', () => {
    it('pins every canonical URL to the www host', () => {
        for (const route of Object.values(SEO_ROUTES)) {
            for (const locale of SEO_LOCALES) {
                const url = absoluteUrl(route, locale);
                expect(url === WWW || url.startsWith(`${WWW}/`)).toBe(true);
                expect(url).not.toMatch(/^https?:\/\/vradar\.com\.br/);
            }
            expect(absoluteUrl(route, 'pt')).not.toContain('vradar.com.br/pt');
        }
    });

    it('uses no PT prefix and the /en prefix for EN', () => {
        expect(absoluteUrl(SEO_ROUTES.home, 'pt')).toBe(WWW);
        expect(absoluteUrl(SEO_ROUTES.home, 'en')).toBe(`${WWW}/en`);

        expect(absoluteUrl(SEO_ROUTES.tutorial, 'pt')).toBe(`${WWW}/tutorial`);
        expect(absoluteUrl(SEO_ROUTES.tutorial, 'en')).toBe(`${WWW}/en/tutorial`);
        expect(absoluteUrl(SEO_ROUTES.terms, 'pt')).toBe(`${WWW}/termos`);
        expect(absoluteUrl(SEO_ROUTES.terms, 'en')).toBe(`${WWW}/en/termos`);
    });

    it('normalizes unknown locales to PT', () => {
        expect(localizedPath(SEO_ROUTES.home, 'fr')).toBe('/');
        expect(localizedPath(SEO_ROUTES.member, 'de')).toBe('/member');
        expect(localizedPath(SEO_ROUTES.member, 'en')).toBe('/en/member');
    });

    it('builds absolute asset URLs on the canonical host', () => {
        expect(absoluteAssetUrl(OG_IMAGE_PATH)).toBe(`${WWW}${OG_IMAGE_PATH}`);
        expect(absoluteAssetUrl('/favicon.svg')).toBe(`${WWW}/favicon.svg`);
    });
});

describe('lib/seo hreflang', () => {
    it('emits pt-BR, en and x-default for the home route', () => {
        expect(languageAlternates(SEO_ROUTES.home)).toEqual({
            'pt-BR': WWW,
            en: `${WWW}/en`,
            'x-default': WWW,
        });
    });

    it('uses translated tournament slugs instead of prefix swapping', () => {
        expect(languageAlternates(SEO_ROUTES.tournament)).toEqual({
            'pt-BR': `${WWW}/torneio-valorant`,
            en: `${WWW}/en/valorant-tournament`,
            'x-default': `${WWW}/torneio-valorant`,
        });

        expect(languageAlternates(SEO_ROUTES.tournamentTeams)).toEqual({
            'pt-BR': `${WWW}/torneio-valorant/times`,
            en: `${WWW}/en/valorant-tournament/teams`,
            'x-default': `${WWW}/torneio-valorant/times`,
        });

        const allAlternates = INDEXABLE_ROUTES.flatMap(({ route }) =>
            Object.values(languageAlternates(route))
        );
        // No canonical alternate may point at a URL that redirects.
        for (const alternate of allAlternates) {
            expect(alternate).not.toMatch(/\/pt(\/|$)/);
            expect(pathOf(alternate)).not.toMatch(/^\/(campeonato|download)(\/|$)/);
        }
    });
});

describe('lib/seo page metadata', () => {
    it('emits a self-referencing canonical on the www host for PT', () => {
        const metadata = buildPageMetadata({
            locale: 'pt',
            route: SEO_ROUTES.tutorial,
            title: 'Guia | VRadar',
            description: 'Descrição',
        });

        expect(metadata.alternates?.canonical).toBe(`${WWW}/tutorial`);
        expect(metadata.alternates?.languages).toEqual({
            'pt-BR': `${WWW}/tutorial`,
            en: `${WWW}/en/tutorial`,
            'x-default': `${WWW}/tutorial`,
        });
        expect(metadata.openGraph?.url).toBe(`${WWW}/tutorial`);
        expect(metadata.robots).toMatchObject({ index: true, follow: true });
    });

    it('emits the translated EN slug for the tournament', () => {
        const metadata = buildPageMetadata({
            locale: 'en',
            route: SEO_ROUTES.tournament,
            title: 'VRadar Cup 2026 | VRadar',
            description: 'Tournament',
        });

        expect(metadata.alternates?.canonical).toBe(`${WWW}/en/valorant-tournament`);
        expect(metadata.alternates?.languages).toEqual({
            'pt-BR': `${WWW}/torneio-valorant`,
            en: `${WWW}/en/valorant-tournament`,
            'x-default': `${WWW}/torneio-valorant`,
        });
        expect(metadata.openGraph?.locale).toBe('en_US');
        expect(metadata.openGraph?.alternateLocale).toEqual(['pt_BR']);
    });

    it('declares the real 640x640 OG asset and a matching Twitter card', () => {
        expect(OG_IMAGE_WIDTH).toBe(640);
        expect(OG_IMAGE_HEIGHT).toBe(640);
        expect(OG_IMAGE_WIDTH / OG_IMAGE_HEIGHT).toBe(1);

        const metadata = buildPageMetadata({
            locale: 'pt',
            route: SEO_ROUTES.home,
            title: 'VRadar',
            description: 'Descrição',
        });

        const images = metadata.openGraph?.images;
        const firstImage = Array.isArray(images) ? images[0] : images;
        expect(firstImage).toMatchObject({
            url: `${WWW}${OG_IMAGE_PATH}`,
            width: 640,
            height: 640,
            alt: OG_IMAGE_ALT.pt,
        });

        // A 640x640 image is square: summary_large_image would be a false claim.
        expect(metadata.twitter).toMatchObject({ card: 'summary' });
        expect(metadata.twitter?.images).toEqual([`${WWW}${OG_IMAGE_PATH}`]);
    });

    it('localizes the OG image alt text', () => {
        expect(ogImage('pt').alt).toBe('VRadar — radar visual para jogadores surdos');
        expect(ogImage('en').alt).toBe('VRadar — visual sound radar for deaf gamers');
        expect(ogImage('pt').alt).not.toBe(ogImage('en').alt);
    });

    it('uses per-network social copy when provided', () => {
        const metadata = buildPageMetadata({
            locale: 'pt',
            route: SEO_ROUTES.home,
            title: 'VRadar',
            description: 'Descrição da página',
            ogTitle: 'OG title',
            ogDescription: 'OG description',
            twitterTitle: 'Twitter title',
            twitterDescription: 'Twitter description',
        });

        expect(metadata.openGraph?.title).toBe('OG title');
        expect(metadata.openGraph?.description).toBe('OG description');
        expect(metadata.twitter).toMatchObject({
            title: 'Twitter title',
            description: 'Twitter description',
        });
    });

    it('does not inherit a home canonical on child pages', () => {
        const tutorial = buildPageMetadata({
            locale: 'pt',
            route: SEO_ROUTES.tutorial,
            title: 'Guia | VRadar',
            description: 'Descrição',
        });
        const terms = buildPageMetadata({
            locale: 'pt',
            route: SEO_ROUTES.terms,
            title: 'Termos | VRadar',
            description: 'Descrição',
        });

        expect(tutorial.alternates?.canonical).not.toBe(absoluteUrl(SEO_ROUTES.home, 'pt'));
        expect(terms.alternates?.canonical).toBe(`${WWW}/termos`);
    });
});

describe('lib/seo noindex metadata', () => {
    it('blocks indexing and does not claim a canonical', () => {
        const metadata = buildNoIndexMetadata('VRadar');

        expect(metadata.robots).toMatchObject({
            index: false,
            follow: false,
            googleBot: { index: false, follow: false, noimageindex: true },
        });
        expect(metadata.alternates).toBeUndefined();
        expect(metadata.title).toBe('VRadar');
    });

    it('can omit the title so the segment keeps its own', () => {
        expect(buildNoIndexMetadata().title).toBeUndefined();
    });
});

describe('lib/seo truncateDescription', () => {
    it('keeps short copy untouched', () => {
        const short = 'Oferecemos garantia de reembolso integral de 7 dias.';
        expect(truncateDescription(short)).toBe(short);
    });

    it('clamps long copy on a word boundary with an ellipsis', () => {
        const long = `${'palavra '.repeat(40)}fim`;
        const result = truncateDescription(long, 155);

        expect(result.length).toBeLessThanOrEqual(155);
        expect(result.endsWith('…')).toBe(true);
        expect(result).not.toMatch(/ …$/);
        // No word may be cut in half.
        expect(result.slice(0, -1).trimEnd().split(' ').every((word) => word === 'palavra')).toBe(true);
    });
});

describe('home SoftwareApplication schema', () => {
    it('uses the BRL price from lib/pricing for PT', () => {
        const schema = buildSoftwareApplicationSchema({
            locale: 'pt',
            description: 'Radar visual',
        });

        expect(schema).toEqual({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'VRadar',
            description: 'Radar visual',
            url: WWW,
            applicationCategory: 'GameApplication',
            operatingSystem: 'Windows 10, Windows 11',
            inLanguage: 'pt-BR',
            offers: { '@type': 'Offer', price: '79.00', priceCurrency: 'BRL' },
        });
    });

    it('uses the USD price from lib/pricing for EN', () => {
        const schema = buildSoftwareApplicationSchema({
            locale: 'en',
            description: 'Visual radar',
        });

        expect(schema.url).toBe(`${WWW}/en`);
        expect(schema.inLanguage).toBe('en');
        expect(schema.offers).toEqual({ '@type': 'Offer', price: '20.00', priceCurrency: 'USD' });
    });

    it('does not claim ratings or extra offers', () => {
        const schema = buildSoftwareApplicationSchema({ locale: 'pt', description: 'Radar visual' });
        expect(schema).not.toHaveProperty('aggregateRating');
        expect(Object.keys(schema.offers).sort()).toEqual(['@type', 'price', 'priceCurrency']);
    });
});

describe('home SEO copy', () => {
    type MetadataCopy = {
        metadata: {
            title: string;
            description: string;
            ogTitle: string;
            ogDescription: string;
            twitterTitle: string;
            twitterDescription: string;
        };
        hero: { video: { play: string; captionNote: string } };
    };

    const socialCopy = (messages: MetadataCopy) => [
        messages.metadata.title,
        messages.metadata.ogTitle,
        messages.metadata.ogDescription,
        messages.metadata.twitterTitle,
        messages.metadata.twitterDescription,
    ];

    it('uses the approved PT description verbatim', () => {
        expect(pt.metadata.description).toBe(
            'Radar visual para jogadores surdos: veja alertas dos sons do jogo na tela. Conheça o VRadar, confira os jogos compatíveis e teste grátis por 15 dias.'
        );
    });

    it('keeps EN description aligned with the PT offer and trial', () => {
        expect(en.metadata.description).toMatch(/try it free for 15 days/i);
        expect(en.metadata.description).toMatch(/supported games/i);
    });

    it('avoids unverified absolutes in social metadata', () => {
        const forbidden = [/sem limites/i, /todos os sons/i, /sem delay/i, /without limits/i, /\ball\b/i, /\bno delay\b/i];
        for (const copy of [...socialCopy(pt), ...socialCopy(en)]) {
            for (const pattern of forbidden) {
                expect(copy).not.toMatch(pattern);
            }
        }
    });

    it('keeps pt/en metadata keys in sync', () => {
        expect(Object.keys(pt.metadata).sort()).toEqual(Object.keys(en.metadata).sort());
    });

    it('removes the unverified captions promise from the hero video labels', () => {
        for (const messages of [pt, en]) {
            for (const label of [messages.hero.video.play, messages.hero.video.captionNote]) {
                expect(label).not.toMatch(/legendas|captions/i);
            }
        }
    });
});

describe('home page wiring', () => {
    it('builds home metadata through buildPageMetadata and renders the schema only on home', () => {
        const home = readFileSync(join(process.cwd(), 'app/[locale]/page.tsx'), 'utf8');
        expect(home).toMatch(/buildPageMetadata\(/);
        expect(home).toMatch(/buildSoftwareApplicationSchema\(/);
        expect(home).toMatch(/application\/ld\+json/);
        expect(home).toMatch(/params: Promise<\{ locale: string \}>/);
    });

    it('does not render the SoftwareApplication schema from the locale layout', () => {
        const layout = readFileSync(join(process.cwd(), 'app/[locale]/layout.tsx'), 'utf8');
        expect(layout).not.toMatch(/SoftwareApplication/);
        expect(layout).not.toMatch(/application\/ld\+json/);
    });
});

describe('app/sitemap', () => {
    const entries = sitemap();

    it('only lists canonical www URLs with no PT prefix', () => {
        for (const entry of entries) {
            expect(entry.url.startsWith(`${WWW}/`) || entry.url === WWW || entry.url === `${WWW}/en`).toBe(true);
            expect(entry.url).not.toMatch(/\/pt(\/|$)/);
            expect(entry.url).not.toMatch(/^https?:\/\/vradar\.com\.br/);
        }
    });

    it('exports every indexable route for both locales', () => {
        expect(entries).toHaveLength(INDEXABLE_ROUTES.length * SEO_LOCALES.length);
        expect(new Set(entries.map((entry) => entry.url)).size).toBe(entries.length);

        for (const { route } of INDEXABLE_ROUTES) {
            for (const locale of SEO_LOCALES) {
                expect(entries.map((entry) => entry.url)).toContain(absoluteUrl(route, locale));
            }
        }
    });

    it('declares hreflang alternates from the route map', () => {
        const tournament = entries.find((entry) => entry.url === `${WWW}/torneio-valorant`);
        expect(tournament?.alternates?.languages).toEqual({
            'pt-BR': `${WWW}/torneio-valorant`,
            en: `${WWW}/en/valorant-tournament`,
            'x-default': `${WWW}/torneio-valorant`,
        });
    });

    it('does not emit a fake lastModified', () => {
        for (const entry of entries) {
            expect(entry.lastModified).toBeUndefined();
        }
    });

    it('excludes private and redirecting routes', () => {
        const urls = entries.map((entry) => entry.url);
        const excluded = [
            '/download',
            '/login',
            '/registro',
            '/recuperar-senha',
            '/redefinir-senha',
            '/member',
            '/checkout/sucesso',
            '/admin',
            '/campeonato',
            '/torneio-valorant/inscrever',
            '/torneio-valorant/sucesso',
            '/torneio-valorant/videos',
            '/en/valorant-tournament/register',
            '/en/valorant-tournament/success',
            '/en/valorant-tournament/videos',
        ];

        for (const path of excluded) {
            expect(urls).not.toContain(`${WWW}${path}`);
        }
    });
});

describe('app/robots', () => {
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    const disallow = (Array.isArray(rules.disallow) ? rules.disallow : [rules.disallow]).filter(
        (value): value is string => typeof value === 'string'
    );

    it('points at the www sitemap', () => {
        expect(result.sitemap).toBe(`${WWW}/sitemap.xml`);
        expect(result.host).toBe(WWW);
    });

    it('blocks the API and only duplicate/alias paths', () => {
        expect(disallow).toEqual(['/api/', '/campeonato', '/en/campeonato', '/pt/']);
    });

    it('keeps noindex pages crawlable so crawlers can read the meta robots tag', () => {
        // Layouts/pages under these paths render <meta name="robots" content="noindex">.
        // robots.txt must NOT block them, otherwise the directive is never seen.
        for (const path of [
            '/admin',
            '/en/admin',
            '/member',
            '/en/member',
            '/login',
            '/en/login',
            '/registro',
            '/recuperar-senha',
            '/redefinir-senha',
            '/checkout/sucesso',
            '/en/checkout/sucesso',
            '/torneio-valorant/inscrever',
            '/torneio-valorant/sucesso',
            '/torneio-valorant/videos',
            '/en/valorant-tournament/register',
            '/en/valorant-tournament/success',
            '/en/valorant-tournament/videos',
            '/download',
            '/en/download',
        ]) {
            expect(disallow).not.toContain(path);
        }
    });

    it('keeps public routes crawlable', () => {
        for (const path of ['/', '/en', '/tutorial', '/en/tutorial', '/torneio-valorant', '/en/valorant-tournament']) {
            expect(disallow).not.toContain(path);
        }
    });
});

describe('middleware hreflang policy', () => {
    it('disables next-intl alternate Link headers so metadata is the only hreflang source', () => {
        const source = readFileSync(join(process.cwd(), 'middleware.ts'), 'utf8');
        expect(source).toMatch(/alternateLinks:\s*false/);
    });
});
