const { MercadoPagoConfig, Payment } = require('mercadopago');

const config = new MercadoPagoConfig({
    accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN,
    options: { testToken: true }
});
const paymentClient = new Payment(config);

(async () => {
    // 1. Try to fetch the known payment 1350024223 directly
    console.log('=== GET payment 1350024223 (known to exist) ===');
    try {
        const p = await paymentClient.get({ id: '1350024223' });
        console.log(JSON.stringify({
            id: p.id,
            status: p.status,
            status_detail: p.status_detail,
            external_reference: p.external_reference,
            preference_id: p.preference_id,
            transaction_amount: p.transaction_amount,
            currency_id: p.currency_id,
            date_created: p.date_created,
        }, null, 2));
    } catch (e) {
        console.log('Error fetching payment:', e.message);
        if (e.response) console.log('HTTP status:', e.response.status);
    }

    // 2. Try search with different param shapes
    console.log('\n=== Search: status filter (approved) ===');
    try {
        const r = await paymentClient.search({ options: { status: 'approved', limit: 10 } });
        console.log('results:', r.results?.length || 0);
        for (const p of r.results || []) console.log(`  id=${p.id} status=${p.status} ref=${p.external_reference}`);
    } catch (e) {
        console.log('Error:', e.message);
        if (e.response) console.log('HTTP status:', e.response.status);
    }

    console.log('\n=== Search: sort/criteria ===');
    try {
        const r = await paymentClient.search({ options: { sort: 'date_created', criteria: 'desc', limit: 10 } });
        console.log('results:', r.results?.length || 0);
        for (const p of r.results || []) console.log(`  id=${p.id} status=${p.status} ref=${p.external_reference} date=${p.date_created}`);
    } catch (e) {
        console.log('Error:', e.message);
        if (e.response) console.log('HTTP status:', e.response.status);
    }
})();
