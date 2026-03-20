const { neon } = require('@neondatabase/serverless');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env' });

async function main() {
    if (!process.env.DATABASE_URL) {
        console.error('Error: DATABASE_URL is not defined in environment variables.');
        console.error('Please add your Neon connection string to .env file as DATABASE_URL.');
        process.exit(1);
    }

    // Get demo user credentials from environment or use defaults for local development
    const email = process.env.DEMO_USER_EMAIL || 'demo@vradar.com.br';
    const password = process.env.DEMO_USER_PASSWORD;

    if (!password) {
        console.error('Error: DEMO_USER_PASSWORD is not defined in environment variables.');
        console.error('Please set DEMO_USER_PASSWORD in your .env file.');
        process.exit(1);
    }

    try {
        console.log('Connecting to Neon Postgres...');
        const sql = neon(process.env.DATABASE_URL);

        console.log('Creating users table...');
        await sql`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255),
                email VARCHAR(255) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                paid BOOLEAN DEFAULT FALSE,
                email_verified BOOLEAN DEFAULT FALSE,
                verification_code VARCHAR(6),
                verification_expires TIMESTAMPTZ,
                reset_token VARCHAR(255),
                reset_token_expires TIMESTAMPTZ,
                stripe_customer_id VARCHAR(255),
                stripe_session_id VARCHAR(255),
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(password, salt);

        console.log(`Creating/Updating demo user: ${email}`);
        await sql`
            INSERT INTO users (name, email, password_hash, paid, email_verified)
            VALUES ('Demo User', ${email}, ${hash}, TRUE, TRUE)
            ON CONFLICT (email)
            DO UPDATE SET password_hash = ${hash}, paid = TRUE, email_verified = TRUE;
        `;

        console.log('Database setup completed successfully!');
        console.log(`Demo user created: ${email}`);
    } catch (err) {
        console.error('Error setting up database:', err);
        process.exit(1);
    }
}

main();
