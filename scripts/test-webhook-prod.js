const crypto = require('crypto');

const SECRET = process.env.MERCADOPAGO_WEBHOOK_SECRET;
const ENDPOINT = 'https://vradar.com.br/api/webhook/mercadopago';
const PAYMENT_ID = '1350024223'; // known approved payment (team 16, already paid → safe no-op)

(async () => {
    const xRequestId = crypto.randomUUID();
    const ts = String(Date.now());
    const manifest = `id:${PAYMENT_ID};request-id:${xRequestId};ts:${ts};`;
    const hash = crypto.createHmac('sha256', SECRET).update(manifest).digest('hex');
    const xSignature = `ts=${ts},v1=${hash}`;

    const url = `${ENDPOINT}?type=payment&data.id=${PAYMENT_ID}`;

    console.log('POST', url);
    console.log('x-signature:', xSignature);
    console.log('x-request-id:', xRequestId);

    const res = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-signature': xSignature,
            'x-request-id': xRequestId,
        },
        body: JSON.stringify({ type: 'payment', data: { id: PAYMENT_ID } }),
    });

    console.log('\nResponse status:', res.status);
    console.log('Response body:', await res.text());

    if (res.status === 200) {
        console.log('\n✓ Webhook endpoint processed the notification successfully (received:true).');
        console.log('  This proves the endpoint + signature + secret work on production.');
        console.log('  If a NEW payment does not update, the webhook is not being DELIVERED by MP,');
        console.log('  or the secret in the MP dashboard differs from MERCADOPAGO_WEBHOOK_SECRET.');
    } else if (res.status === 401) {
        console.log('\n✗ SIGNATURE MISMATCH on production.');
        console.log('  The secret MP uses to sign differs from MERCADOPAGO_WEBHOOK_SECRET in Vercel.');
    } else {
        console.log('\n⚠ Unexpected status. Check Vercel function logs for details.');
    }
})();
