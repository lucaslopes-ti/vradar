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

        // ── Championship tables ──
        console.log('Creating championships table...');
        await sql`
            CREATE TABLE IF NOT EXISTS championships (
                id SERIAL PRIMARY KEY,
                slug VARCHAR(64) UNIQUE NOT NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                starts_at TIMESTAMPTZ NOT NULL,
                ends_at TIMESTAMPTZ,
                registration_opens_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                registration_closes_at TIMESTAMPTZ NOT NULL,
                max_teams INT NOT NULL DEFAULT 32,
                prize_pool TEXT,
                rules_url TEXT,
                format TEXT,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
            );
        `;

        console.log('Creating teams table...');
        await sql`
            CREATE TABLE IF NOT EXISTS teams (
                id SERIAL PRIMARY KEY,
                championship_id INT NOT NULL REFERENCES championships(id) ON DELETE CASCADE,
                captain_user_id INT REFERENCES users(id) ON DELETE SET NULL,
                name VARCHAR(64) NOT NULL,
                tag VARCHAR(8) NOT NULL,
                logo_url TEXT,
                contact_email VARCHAR(255) NOT NULL,
                contact_discord VARCHAR(64),
                status VARCHAR(32) NOT NULL DEFAULT 'pending_payment',
                payment_status VARCHAR(32) NOT NULL DEFAULT 'pending',
                stripe_session_id VARCHAR(255),
                stripe_payment_intent_id VARCHAR(255),
                paid_at TIMESTAMPTZ,
                approved_at TIMESTAMPTZ,
                rejected_reason TEXT,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (championship_id, name)
            );
        `;

        console.log('Creating team_players table...');
        await sql`
            CREATE TABLE IF NOT EXISTS team_players (
                id SERIAL PRIMARY KEY,
                team_id INT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
                role VARCHAR(16) NOT NULL,
                full_name VARCHAR(255) NOT NULL,
                valorant_nick VARCHAR(64) NOT NULL,
                riot_id VARCHAR(128) NOT NULL,
                rank VARCHAR(32) NOT NULL,
                email VARCHAR(255),
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
            );
        `;

        // Seed an active championship if none exists
        const existingChamps = await sql`SELECT id FROM championships WHERE is_active = TRUE LIMIT 1`;
        if (existingChamps.length === 0) {
            console.log('Seeding default championship...');
            const regCloses = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days from now
            const startsAt = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000); // 45 days from now
            await sql`
                INSERT INTO championships (
                    slug, name, description, starts_at, registration_closes_at,
                    max_teams, prize_pool, format, is_active
                )
                VALUES (
                    'vradar-cup-2026',
                    'VRadar Cup 2026',
                    'Campeonato oficial de Valorant organizado pela VRadar. 32 times, formato eliminatória dupla, premiação para os 3 primeiros colocados.',
                    ${startsAt.toISOString()},
                    ${regCloses.toISOString()},
                    32,
                    'R$ 5.000 (1º lugar: R$ 2.500 | 2º lugar: R$ 1.500 | 3º lugar: R$ 1.000)',
                    'Eliminatória simples - MD3 nas quartas, MD5 na semi e final',
                    TRUE
                )
            `;
        }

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
