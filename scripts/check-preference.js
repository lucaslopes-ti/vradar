const { MercadoPagoConfig, Preference, WebhookSignatureValidator } = require('mercadopago');
const crypto = require('crypto');

const config = new MercadoPagoConfig({
    accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN,
    options: { testToken: true }
});
const preference = new Preference(config);

(async () => {
    // 1. Inspect team 21's preference — check notification_url
    console.log('=== Preference for team 21 ===');
    try {
        const pref = await preference.get({ preferenceId: '42452179-0ff8d85f-737a-488c-b906-b8fdfa2dc01f' });
        console.log(JSON.stringify({
            id: pref.id,
            init_point: pref.init_point,
            sandbox_init_point: pref.sandbox_init_point,
            notification_url: pref.notification_url,
            external_reference: pref.external_reference,
        }, null, 2));
    } catch (e) {
        console.log('Error fetching preference:', e.message);
        if (e.response) console.log('HTTP:', e.response.status);
    }

    // 2. Verify signature logic with the webhook secret
    console.log('\n=== Signature validation test ===');
    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
    console.log('Secret configured:', !!secret, secret ? `(${secret.length} chars)` : 'NO SECRET');
    if (secret) {
        const dataId = '1350024223';
        const xRequestId = 'test-request-id-123';
        const ts = String(Date.now());
        const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
        const hash = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
        const xSignature = `ts=${ts},v1=${hash}`;

        try {
            WebhookSignatureValidator.validate({
                xSignature,
                xRequestId,
                dataId,
                secret,
                toleranceSeconds: 300,
            });
            console.log('✓ Signature validates correctly with this secret');
        } catch (e) {
            console.log('✗ Signature FAILED:', e.message);
        }
    }
})();
