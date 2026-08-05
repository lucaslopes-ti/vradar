import { MercadoPagoConfig, Preference } from 'mercadopago';

let mpConfig: MercadoPagoConfig | null = null;

export function getMercadoPago() {
    if (!mpConfig) {
        if (!process.env.MERCADOPAGO_ACCESS_TOKEN) {
            throw new Error('MERCADOPAGO_ACCESS_TOKEN is not configured');
        }
        mpConfig = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN });
    }
    return {
        config: mpConfig,
        preference: new Preference(mpConfig)
    };
}
