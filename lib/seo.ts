import type { Metadata } from 'next';
import { getPricing } from './pricing';

/**
 * Single source of truth for technical SEO metadata.
 *
 * Rules encoded here (see docs/adr if you change them):
 * - Canonical host is www.vradar.com.br (apex redirects to www at the edge).
 * - PT uses no locale prefix (`/`), EN uses `/en`.
 * - Only public, indexable routes are listed in INDEXABLE_ROUTES (sitemap).
 * - The OG image asset is 640x640, so it must be declared as such (no fake 1200x630).
 * - Tournament slugs are translated (PT `/torneio-valorant`, EN `/en/valorant-tournament`),
 *   so hreflang must come from this map, never from prefix swapping.
 */

export const SITE_URL = 'https://www.vradar.com.br';
export const SITE_NAME = 'VRadar';

export const OG_IMAGE_PATH = '/images/og-image.png';
export const OG_IMAGE_WIDTH = 640;
export const OG_IMAGE_HEIGHT = 640;
export const OG_IMAGE_ALT: Record<SeoLocale, string> = {
    pt: 'VRadar — radar visual para jogadores surdos',
    en: 'VRadar — visual sound radar for deaf gamers',
};

export type SeoLocale = 'pt' | 'en';

/** Locales that have indexable content. Keep in sync with `locales` in i18n/request. */
export const SEO_LOCALES: readonly SeoLocale[] = ['pt', 'en'];

export type LocalizedRoute = {
    readonly pt: string;
    readonly en: string;
};

export const SEO_ROUTES = {
    home: { pt: '/', en: '/en' },
    tutorial: { pt: '/tutorial', en: '/en/tutorial' },
    terms: { pt: '/termos', en: '/en/termos' },
    privacy: { pt: '/privacidade', en: '/en/privacidade' },
    refund: { pt: '/reembolso', en: '/en/reembolso' },
    tournament: { pt: '/torneio-valorant', en: '/en/valorant-tournament' },
    tournamentTeams: { pt: '/torneio-valorant/times', en: '/en/valorant-tournament/teams' },
    tournamentRegister: { pt: '/torneio-valorant/inscrever', en: '/en/valorant-tournament/register' },
    tournamentSuccess: { pt: '/torneio-valorant/sucesso', en: '/en/valorant-tournament/success' },
    tournamentVideos: { pt: '/torneio-valorant/videos', en: '/en/valorant-tournament/videos' },
    login: { pt: '/login', en: '/en/login' },
    register: { pt: '/registro', en: '/en/registro' },
    forgotPassword: { pt: '/recuperar-senha', en: '/en/recuperar-senha' },
    resetPassword: { pt: '/redefinir-senha', en: '/en/redefinir-senha' },
    member: { pt: '/member', en: '/en/member' },
    checkoutSuccess: { pt: '/checkout/sucesso', en: '/en/checkout/sucesso' },
} as const satisfies Record<string, LocalizedRoute>;

export type SeoRouteName = keyof typeof SEO_ROUTES;

/** Public routes that return 200 without authentication and should be indexed. */
export const INDEXABLE_ROUTES: ReadonlyArray<{
    route: LocalizedRoute;
    changeFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
    priority: number;
}> = [
    { route: SEO_ROUTES.home, changeFrequency: 'weekly', priority: 1 },
    { route: SEO_ROUTES.tournament, changeFrequency: 'weekly', priority: 0.9 },
    { route: SEO_ROUTES.tournamentTeams, changeFrequency: 'daily', priority: 0.7 },
    { route: SEO_ROUTES.tutorial, changeFrequency: 'monthly', priority: 0.7 },
    { route: SEO_ROUTES.terms, changeFrequency: 'yearly', priority: 0.3 },
    { route: SEO_ROUTES.privacy, changeFrequency: 'yearly', priority: 0.3 },
    { route: SEO_ROUTES.refund, changeFrequency: 'yearly', priority: 0.3 },
];

export function normalizeLocale(locale: string): SeoLocale {
    return locale === 'en' ? 'en' : 'pt';
}

/** Locale-aware relative path for a logical route (PT has no prefix). */
export function localizedPath(route: LocalizedRoute, locale: string): string {
    return route[normalizeLocale(locale)];
}

/** Absolute asset URL on the canonical host. */
export function absoluteAssetUrl(path: string): string {
    return new URL(path, SITE_URL).toString();
}

/** Absolute URL on the canonical host (home has no trailing slash). */
export function absoluteUrl(route: LocalizedRoute, locale: string): string {
    const path = localizedPath(route, locale);
    return path === '/' ? SITE_URL : `${SITE_URL}${path}`;
}

/**
 * hreflang map for a logical route.
 * `x-default` points at PT because PT is the default locale of the product.
 */
export function languageAlternates(route: LocalizedRoute): Record<string, string> {
    return {
        'pt-BR': absoluteUrl(route, 'pt'),
        en: absoluteUrl(route, 'en'),
        'x-default': absoluteUrl(route, 'pt'),
    };
}

/** OG image descriptor with a locale-appropriate alt text. */
export function ogImage(locale: string) {
    return {
        url: absoluteAssetUrl(OG_IMAGE_PATH),
        width: OG_IMAGE_WIDTH,
        height: OG_IMAGE_HEIGHT,
        alt: OG_IMAGE_ALT[normalizeLocale(locale)],
        type: 'image/png' as const,
    };
}

export type PageMetadataInput = {
    locale: string;
    route: LocalizedRoute;
    /** Full document title (do not double-append the brand). */
    title: string;
    description: string;
    ogTitle?: string;
    ogDescription?: string;
    twitterTitle?: string;
    twitterDescription?: string;
};

/**
 * Metadata for a public, indexable page: self-referencing canonical on the
 * canonical host, hreflang derived from the route map, and OG/Twitter data
 * matching the real 640x640 asset.
 */
export function buildPageMetadata({
    locale,
    route,
    title,
    description,
    ogTitle,
    ogDescription,
    twitterTitle,
    twitterDescription,
}: PageMetadataInput): Metadata {
    const normalized = normalizeLocale(locale);
    const canonical = absoluteUrl(route, normalized);
    const image = ogImage(normalized);
    const socialTitle = ogTitle ?? title;
    const socialDescription = ogDescription ?? description;

    return {
        title,
        description,
        alternates: {
            canonical,
            languages: languageAlternates(route),
        },
        openGraph: {
            type: 'website',
            siteName: SITE_NAME,
            locale: normalized === 'pt' ? 'pt_BR' : 'en_US',
            alternateLocale: normalized === 'pt' ? ['en_US'] : ['pt_BR'],
            url: canonical,
            title: socialTitle,
            description: socialDescription,
            images: [image],
        },
        twitter: {
            // The asset is square (640x640), so "summary" is the accurate card type.
            card: 'summary',
            title: twitterTitle ?? socialTitle,
            description: twitterDescription ?? socialDescription,
            images: [image.url],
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

/**
 * Metadata for private / non-indexable pages (auth, member, admin, checkout,
 * protected registration and upload screens). No canonical is emitted: a
 * noindex page should not claim the home/other page's canonical URL.
 */
export function buildNoIndexMetadata(title?: string): Metadata {
    return {
        ...(title ? { title } : {}),
        robots: {
            index: false,
            follow: false,
            nocache: true,
            googleBot: {
                index: false,
                follow: false,
                noimageindex: true,
            },
        },
    };
}

/** Clamp a copy block into a meta-description sized string without cutting words. */
export function truncateDescription(text: string, maxLength = 155): string {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean.length <= maxLength) return clean;

    const cut = clean.slice(0, maxLength - 1);
    const lastSpace = cut.lastIndexOf(' ');
    const base = lastSpace > 0 ? cut.slice(0, lastSpace) : cut;
    return `${base.trimEnd()}…`;
}

export type SoftwareApplicationSchema = {
    '@context': 'https://schema.org';
    '@type': 'SoftwareApplication';
    name: string;
    description: string;
    url: string;
    applicationCategory: string;
    operatingSystem: string;
    inLanguage: string;
    offers: {
        '@type': 'Offer';
        price: string;
        priceCurrency: string;
    };
};

/**
 * Home-only JSON-LD. Pricing comes from `lib/pricing` (single source) and the
 * URL is the canonical home for the locale. Must be rendered only on the home
 * page, never from a shared layout.
 */
export function buildSoftwareApplicationSchema({
    locale,
    description,
}: {
    locale: string;
    description: string;
}): SoftwareApplicationSchema {
    const normalized = normalizeLocale(locale);
    const pricing = getPricing(normalized);

    return {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: SITE_NAME,
        description,
        url: absoluteUrl(SEO_ROUTES.home, normalized),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Windows 10, Windows 11',
        inLanguage: normalized === 'pt' ? 'pt-BR' : 'en',
        offers: {
            '@type': 'Offer',
            price: (pricing.amount / 100).toFixed(2),
            priceCurrency: pricing.currency.toUpperCase(),
        },
    };
}
