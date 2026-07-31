export const PRICING = {
    BRL: {
        currency: 'brl',
        amount: 7900, // in cents
        display: 'R$ 79',
        original: 'R$ 99',
    },
    USD: {
        currency: 'usd',
        amount: 2000, // in cents
        display: '$20',
        original: null,
    },
} as const;

export function getPricing(locale: string) {
    return locale === 'pt' ? PRICING.BRL : PRICING.USD;
}

// ── Championship entry fees (per team) ──
export const CHAMPIONSHIP_PRICING = {
    BRL: {
        currency: 'brl',
        amount: 5000, // R$ 50 per team
        display: 'R$ 50',
    },
    USD: {
        currency: 'usd',
        amount: 1500, // $15 per team
        display: '$15',
    },
} as const;

export function getChampionshipPricing(locale: string) {
    return locale === 'pt' ? CHAMPIONSHIP_PRICING.BRL : CHAMPIONSHIP_PRICING.USD;
}
