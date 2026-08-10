const { neon } = require('@neondatabase/serverless');
const sql = neon(process.env.DATABASE_URL);

(async () => {
    // Direct lookup — why did team 16 not match?
    console.log('=== Direct team 16 lookup ===');
    const r1 = await sql`SELECT id, name, status, payment_status FROM teams WHERE id = 16`;
    console.log('by id = 16:', JSON.stringify(r1));

    const r2 = await sql`SELECT id, name, status, payment_status FROM teams WHERE id = ${16}`;
    console.log('by id = ${16}:', JSON.stringify(r2));

    const ref = '16';
    console.log('typeof Number(ref):', typeof Number(ref), Number(ref));
    const r3 = await sql`SELECT id, name, status, payment_status FROM teams WHERE id = ${Number(ref)}`;
    console.log('by Number(ref):', JSON.stringify(r3));

    console.log('\n=== Championship fee for team 16 ===');
    const r4 = await sql`
        SELECT t.id, t.name, c.inscription_fee_cents
        FROM teams t JOIN championships c ON c.id = t.championship_id
        WHERE t.id = 16
    `;
    console.log(JSON.stringify(r4));
})();
