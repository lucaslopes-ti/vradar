const { neon } = require('@neondatabase/serverless');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env' });

async function main() {
    if (!process.env.DATABASE_URL) {
        console.error('Error: DATABASE_URL is not defined.');
        process.exit(1);
    }

    try {
        const sql = neon(process.env.DATABASE_URL);
        console.log('Adicionando colunas do Mercado Pago à tabela teams...');

        await sql`
            ALTER TABLE teams ADD COLUMN IF NOT EXISTS mp_preference_id VARCHAR(255);
        `;

        await sql`
            ALTER TABLE teams ADD COLUMN IF NOT EXISTS mp_payment_id VARCHAR(255);
        `;

        await sql`
            ALTER TABLE teams ADD COLUMN IF NOT EXISTS amount_paid_cents INT;
        `;

        await sql`
            ALTER TABLE teams ADD COLUMN IF NOT EXISTS amount_paid_currency VARCHAR(3) DEFAULT 'brl';
        `;

        console.log('Adicionando colunas do Mercado Pago à tabela users...');
        await sql`
            ALTER TABLE users ADD COLUMN IF NOT EXISTS mp_customer_id VARCHAR(255);
        `;

        console.log('Sucesso!');
    } catch (err) {
        console.error('Erro:', err);
        process.exit(1);
    }
}

main();
