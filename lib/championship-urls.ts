/**
 * Championship URL helpers.
 *
 * User-facing URLs:
 *   PT: /pt/torneio-valorant            (alias: /torneio-valorant)
 *        /pt/torneio-valorant/inscrever
 *        /pt/torneio-valorant/times
 *        /pt/torneio-valorant/sucesso
 *   EN: /en/valorant-tournament
 *        /en/valorant-tournament/register
 *        /en/valorant-tournament/teams
 *        /en/valorant-tournament/success
 *
 * These are mapped to the internal /[locale]/campeonato/* paths via rewrites
 * in next.config.ts. Old /[locale]/campeonato/* URLs are 301-redirected to the new ones.
 */

const BASE_URLS: Record<string, string> = {
    pt: '/pt/torneio-valorant',
    en: '/en/valorant-tournament',
};

const SUB_ROUTES: Record<string, { register: string; teams: string; success: string }> = {
    pt: { register: '/inscrever', teams: '/times', success: '/sucesso' },
    en: { register: '/register', teams: '/teams', success: '/success' },
};

function normalizeLocale(locale: string): 'pt' | 'en' {
    return locale === 'en' ? 'en' : 'pt';
}

export function getChampionshipBaseUrl(locale: string): string {
    return BASE_URLS[normalizeLocale(locale)];
}

export function getChampionshipUrl(locale: string, subPath: string = ''): string {
    const base = getChampionshipBaseUrl(locale);
    if (!subPath) return base;
    const clean = subPath.startsWith('/') ? subPath : `/${subPath}`;
    return `${base}${clean}`;
}

export function getChampionshipRegisterUrl(locale: string): string {
    return getChampionshipUrl(locale, SUB_ROUTES[normalizeLocale(locale)].register);
}

export function getChampionshipTeamsUrl(locale: string): string {
    return getChampionshipUrl(locale, SUB_ROUTES[normalizeLocale(locale)].teams);
}

export function getChampionshipSuccessUrl(locale: string): string {
    return getChampionshipUrl(locale, SUB_ROUTES[normalizeLocale(locale)].success);
}
