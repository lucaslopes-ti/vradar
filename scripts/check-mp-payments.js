const { MercadoPagoConfig, Payment } = require('mercadopago');

const config = new MercadoPagoConfig({
    accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN,
    options: { testToken: true }
});
const paymentClient = new Payment(config);

(async () => {
    // Search by external_reference for each team
    for (const teamId of [12, 13, 14, 15, 16]) {
        try {
            const result = await paymentClient.search({
                options: {
                    external_reference: String(teamId),
                    limit: 5
                }
            });
            if (result.results && result.results.length > 0) {
                console.log(`Team ${teamId}:`);
                for (const p of result.results) {
                    console.log(JSON.stringify({
                        id: p.id,
                        status: p.status,
                        external_reference: p.external_reference,
                        transaction_amount: p.transaction_amount,
                    }, null, 2));
                }
            } else {
                console.log(`Team ${teamId}: no payments`);
            }
        } catch (e) {
            console.log(`Team ${teamId}: error - ${e.message}`);
        }
    }

    // Also try listing all payments without filters
    try {
        const all = await paymentClient.search({ options: { limit: 50 } });
        console.log(`\nAll payments: ${all.results?.length || 0}`);
        for (const p of all.results || []) {
            console.log(`  id=${p.id} status=${p.status} ref=${p.external_reference} amount=${p.transaction_amount}`);
        }
    } catch (e) {
        console.log(`All search error: ${e.message}`);
    }
})();
