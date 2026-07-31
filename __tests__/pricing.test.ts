import { getPricing, getChampionshipPricing, PRICING, CHAMPIONSHIP_PRICING } from '@/lib/pricing';

describe('getPricing', () => {
    it('should return BRL pricing for pt locale', () => {
        const pricing = getPricing('pt');
        expect(pricing).toBe(PRICING.BRL);
        expect(pricing.currency).toBe('brl');
        expect(pricing.amount).toBe(7900);
        expect(pricing.display).toBe('R$ 79');
    });

    it('should return USD pricing for en locale', () => {
        const pricing = getPricing('en');
        expect(pricing).toBe(PRICING.USD);
        expect(pricing.currency).toBe('usd');
        expect(pricing.amount).toBe(2000);
        expect(pricing.display).toBe('$20');
    });

    it('should return USD pricing for unknown locale', () => {
        const pricing = getPricing('fr');
        expect(pricing).toBe(PRICING.USD);
    });
});

describe('getChampionshipPricing', () => {
    it('should return BRL championship pricing for pt locale', () => {
        const pricing = getChampionshipPricing('pt');
        expect(pricing).toBe(CHAMPIONSHIP_PRICING.BRL);
        expect(pricing.currency).toBe('brl');
        expect(pricing.amount).toBe(5000);
        expect(pricing.display).toBe('R$ 50');
    });

    it('should return USD championship pricing for en locale', () => {
        const pricing = getChampionshipPricing('en');
        expect(pricing).toBe(CHAMPIONSHIP_PRICING.USD);
        expect(pricing.currency).toBe('usd');
        expect(pricing.amount).toBe(1500);
        expect(pricing.display).toBe('$15');
    });

    it('should fall back to USD for unknown locales', () => {
        const pricing = getChampionshipPricing('fr');
        expect(pricing).toBe(CHAMPIONSHIP_PRICING.USD);
    });
});

