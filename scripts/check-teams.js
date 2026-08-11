const { neon } = require('@neondatabase/serverless');
const sql = neon(process.env.DATABASE_URL);
(async () => {
    const r = await sql`SELECT id, name, status, payment_status, mp_preference_id, mp_payment_id, created_at FROM teams ORDER BY id DESC LIMIT 10`;
    console.log(JSON.stringify(r, null, 2));
})();
