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

    try {
        console.log('Connecting to Neon Postgres...');
        const sql = neon(process.env.DATABASE_URL);

        console.log('Creating users table...');
        await sql`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        paid BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `;

        // Create demo user
        const email = 'demo@vradar.com.br';
        const password = 'demo123';
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(password, salt);

        console.log(`Creating/Updating demo user: ${email}`);
        await sql`
      INSERT INTO users (email, password_hash, paid)
      VALUES (${email}, ${hash}, TRUE)
      ON CONFLICT (email) 
      DO UPDATE SET password_hash = ${hash}, paid = TRUE;
    `;

        console.log('Database setup completed successfully!');
        console.log('Demo user created: demo@vradar.com.br / demo123');
    } catch (err) {
        console.error('Error setting up database:', err);
        process.exit(1);
    }
}

main();
