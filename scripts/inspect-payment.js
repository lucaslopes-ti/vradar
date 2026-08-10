const { MercadoPagoConfig, Payment } = require('mercadopago');

const config = new MercadoPagoConfig({
    accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN,
    options: { testToken: true }
});
const paymentClient = new Payment(config);

(async () => {
    // Fetch the known payment and dump ALL fields relevant to preference matching
    const p = await paymentClient.get({ id: '1350024223' });

    console.log('=== Full payment inspection ===');
    console.log('id:', p.id);
    console.log('status:', p.status);
    console.log('top-level preference_id:', JSON.stringify(p.preference_id));
    console.log('metadata:', JSON.stringify(p.metadata, null, 2));
    console.log('external_reference:', JSON.stringify(p.external_reference));
    console.log('transaction_amount:', p.transaction_amount);
    console.log('total_paid_amount:', p.transaction_details?.total_paid_amount);
    console.log('currency_id:', p.currency_id);

    // Does ANY field carry the preference?
    const allKeys = Object.keys(p);
    const prefKeys = allKeys.filter(k => String(k).toLowerCase().includes('pref'));
    console.log('\nFields mentioning "pref":', prefKeys);
    for (const k of prefKeys) {
        console.log(`  ${k}:`, JSON.stringify(p[k]));
    }

    // metadata keys
    if (p.metadata) {
        console.log('\nmetadata keys:', Object.keys(p.metadata));
    }
})();
