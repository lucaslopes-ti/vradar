const { MercadoPagoConfig, Preference } = require('mercadopago');

const config = new MercadoPagoConfig({
    accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN,
    options: { testToken: true }
});
const preference = new Preference(config);

(async () => {
    try {
        const res = await preference.create({
            body: {
                items: [
                    {
                        id: '1',
                        title: 'Teste Diagnóstico - Inscrição',
                        description: 'Diagnóstico da resposta do MP',
                        quantity: 1,
                        unit_price: 50.00,
                        currency_id: 'BRL',
                    }
                ],
                payer: { email: 'test@test.com' },
                back_urls: {
                    success: 'https://vradar.com.br/pt/torneio-valorant/sucesso?team_id=1',
                    failure: 'https://vradar.com.br/pt/torneio-valorant/inscrever',
                    pending: 'https://vradar.com.br/pt/torneio-valorant/inscrever',
                },
                auto_return: 'approved',
                external_reference: '1',
                metadata: { type: 'championship_team', teamId: '1', championshipId: '1', userId: '1' },
                notification_url: 'https://vradar.com.br/api/webhook/mercadopago',
            }
        });

        console.log('FULL RESPONSE:');
        console.log(JSON.stringify(res, null, 2));
        console.log('\n--- KEY CHECKS ---');
        console.log('id:', res.id);
        console.log('init_point:', JSON.stringify(res.init_point));
        console.log('sandbox_init_point:', JSON.stringify(res.sandbox_init_point));
        console.log('has init_point:', typeof res.init_point === 'string' && res.init_point.trim() !== '');
        console.log('has sandbox_init_point:', typeof res.sandbox_init_point === 'string' && res.sandbox_init_point.trim() !== '');
    } catch (e) {
        console.error('ERROR creating preference:');
        console.error(JSON.stringify(e, null, 2));
        console.error('message:', e.message);
    }
})();
