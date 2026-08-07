const { neon } = require('@neondatabase/serverless');
const sql = neon(process.env.DATABASE_URL);
(async () => {
    const r = await sql`SELECT id, name, status, payment_status, mp_preference_id, contact_email FROM teams WHERE id = 17`;
    console.log(JSON.stringify(r[0], null, 2));
})();
