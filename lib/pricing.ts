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
