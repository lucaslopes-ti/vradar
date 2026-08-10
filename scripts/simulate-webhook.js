const { MercadoPagoConfig, Payment } = require('mercadopago');
const { neon } = require('@neondatabase/serverless');

const config = new MercadoPagoConfig({
    accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN,
    options: { testToken: true }
});
const paymentClient = new Payment(config);
const sql = neon(process.env.DATABASE_URL);

const PAYMENT_ID = '1350024223';

(async () => {
    console.log('=== Simulating webhook processing for payment', PAYMENT_ID, '===');
    try {
        // 1. Fetch payment
        console.log('\n[1] Fetching payment from MP API...');
        const payment = await paymentClient.get({ id: PAYMENT_ID });
        console.log('   status:', payment.status);
        console.log('   external_reference:', payment.external_reference);
        console.log('   preference_id:', payment.preference_id);
        console.log('   transaction_amount:', payment.transaction_amount);
        console.log('   currency_id:', payment.currency_id);
        console.log('   transaction_details:', JSON.stringify(payment.transaction_details));

        // 2. Find team
        const externalReference = payment.external_reference;
        console.log('\n[2] Looking up team by external_reference:', externalReference);
        const rows = await sql`
            SELECT t.id, t.name, t.contact_email, t.mp_preference_id, c.inscription_fee_cents
            FROM teams t
            JOIN championships c ON c.id = t.championship_id
            WHERE t.id = ${Number(externalReference)}
        `;
        const team = rows[0];
        if (!team) { console.log('   ✗ Team not found'); return; }
        console.log('   team:', team.name, '| mp_preference_id:', team.mp_preference_id);
        console.log('   inscription_fee_cents:', team.inscription_fee_cents);

        // 3. Amount validation
        const amountPaidCents = Math.round((payment.transaction_details?.total_paid_amount ?? payment.transaction_amount) * 100);
        console.log('\n[3] Amount check — paid:', amountPaidCents, 'cents vs expected:', team.inscription_fee_cents);
        if (amountPaidCents !== Number(team.inscription_fee_cents)) {
            console.log('   ✗ AMOUNT MISMATCH!');
        } else {
            console.log('   ✓ Amount matches');
        }
    } catch (e) {
        console.log('\n✗ ERROR:', e.message);
        if (e.response) console.log('  HTTP:', e.response.status, JSON.stringify(e.response.data || {}).slice(0, 500));
        if (e.cause) console.log('  cause:', e.cause.message);
    }
})();
