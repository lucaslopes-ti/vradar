const ENDPOINT = 'https://vradar.com.br/api/webhook/mercadopago';

(async () => {
    // Test 1: INVALID signature — new code returns 401 "Invalid signature";
    // old code (pre-signature-validation) would return 200 received:true.
    console.log('=== Test 1: invalid signature ===');
    const res1 = await fetch(`${ENDPOINT}?type=payment&data.id=999999`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-signature': 'ts=123456789,v1=deadbeef',
            'x-request-id': 'test-invalid-sig',
        },
        body: JSON.stringify({ type: 'payment', data: { id: 999999 } }),
    });
    console.log('status:', res1.status);
    console.log('body:', await res1.text());

    // Test 2: no signature at all
    console.log('\n=== Test 2: no signature ===');
    const res2 = await fetch(`${ENDPOINT}?type=payment&data.id=999999`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'payment', data: { id: 999999 } }),
    });
    console.log('status:', res2.status);
    console.log('body:', await res2.text());

    // Test 3: valid signature but payment 999999 doesn't exist → should hit MP API
    // and either return received:true (payment fetch fails → 500 or handled).
    const crypto = require('crypto');
    const SECRET = process.env.MERCADOPAGO_WEBHOOK_SECRET;
    const xRequestId = crypto.randomUUID();
    const ts = String(Date.now());
    const manifest = `id:999999;request-id:${xRequestId};ts:${ts};`;
    const hash = crypto.createHmac('sha256', SECRET).update(manifest).digest('hex');
    const xSignature = `ts=${ts},v1=${hash}`;

    console.log('\n=== Test 3: valid signature, nonexistent payment 999999 ===');
    const res3 = await fetch(`${ENDPOINT}?type=payment&data.id=999999`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-signature': xSignature,
            'x-request-id': xRequestId,
        },
        body: JSON.stringify({ type: 'payment', data: { id: 999999 } }),
    });
    console.log('status:', res3.status);
    console.log('body:', await res3.text());
})();
