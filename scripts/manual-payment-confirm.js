const { neon } = require('@neondatabase/serverless');
const sql = neon(process.env.DATABASE_URL);

const PAYMENT_ID = '1350024223';
const TEAM_ID = 16;

(async () => {
    // 1. Check current state
    const before = await sql`SELECT id, name, status, payment_status, mp_payment_id FROM teams WHERE id = ${TEAM_ID}`;
    console.log('BEFORE:', JSON.stringify(before[0]));

    // 2. Update: mark as paid + pending_approval (same as webhook handler)
    const updated = await sql`
        UPDATE teams
        SET payment_status = 'paid',
            paid_at = NOW(),
            mp_payment_id = ${PAYMENT_ID},
            amount_paid_cents = 5000,
            amount_paid_currency = 'brl',
            status = 'pending_approval',
            updated_at = NOW()
        WHERE id = ${TEAM_ID}
          AND payment_status = 'pending'
        RETURNING id, name, status, payment_status, mp_payment_id
    `;

    if (updated.length > 0) {
        console.log('UPDATED:', JSON.stringify(updated[0]));
        console.log('SUCCESS: Time agora está pending_approval com pagamento confirmado');
    } else {
        console.log('NO CHANGE: time já processado ou não encontrado');
    }
})();
