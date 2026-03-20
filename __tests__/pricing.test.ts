import { getPricing, PRICING } from '@/lib/pricing';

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
