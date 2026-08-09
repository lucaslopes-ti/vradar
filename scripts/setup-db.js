const { neon } = require('@neondatabase/serverless');
const postgres = require('postgres');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env' });

/** Neon's HTTP driver only works against neon.tech hosts; anything else
 *  (local Postgres, standalone servers) falls back to postgres.js. */
function createClient(url) {
    try {
        const host = new URL(url).hostname.toLowerCase();
        if (host.endsWith('neon.tech')) {
            return neon(url);
        }
    } catch {
        // malformed URL: let neon surface the error
    }
    return postgres(url);
}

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
        console.log('Connecting to Postgres...');
        const sql = createClient(process.env.DATABASE_URL);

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
                mp_customer_id VARCHAR(255),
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
                contact_whatsapp VARCHAR(255),
                contact_discord VARCHAR(64),
                status VARCHAR(32) NOT NULL DEFAULT 'pending_payment',
                payment_status VARCHAR(32) NOT NULL DEFAULT 'pending',
                stripe_session_id VARCHAR(255),
                stripe_payment_intent_id VARCHAR(255),
                mp_preference_id VARCHAR(255),
                mp_payment_id VARCHAR(255),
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

        // ── team_players (extensions) ──
        console.log('Extending team_players table (video validation)...');
        await sql`
            ALTER TABLE team_players ADD COLUMN IF NOT EXISTS video_status VARCHAR(16) NOT NULL DEFAULT 'missing';
        `;
        await sql`
            ALTER TABLE team_players ADD COLUMN IF NOT EXISTS validated_at TIMESTAMPTZ;
        `;
        await sql`
            ALTER TABLE team_players ADD COLUMN IF NOT EXISTS guardian_declaration BOOLEAN NOT NULL DEFAULT FALSE;
        `;
        await sql`
            ALTER TABLE team_players ADD COLUMN IF NOT EXISTS age_years SMALLINT;
        `;

        // ── team_players.email: mandatory per player, with a SAFE legacy backfill ──
        // New registrations always provide an email (teamPlayerSchema requires a
        // non-empty valid email and the insert never falls back to NULL). Legacy
        // rows created before email was mandatory may still be NULL/empty. We
        // never add a NOT NULL constraint here (it would fail on legacy data);
        // instead we (1) ensure the column exists, (2) best-effort backfill the
        // captain's email from teams.contact_email (its most reliable source),
        // and (3) report how many rows still lack an email so ops can decide.
        // No data is deleted or overwritten: rows that already have a non-empty
        // email are untouched.
        await sql`
            ALTER TABLE team_players ADD COLUMN IF NOT EXISTS email VARCHAR(255);
        `;

        console.log('Backfilling team_players.email from teams.contact_email (captain rows only)...');
        const emailBackfill = await sql`
            UPDATE team_players tp
            SET email = t.contact_email
            FROM teams t
            WHERE tp.team_id = t.id
              AND tp.role = 'captain'
              AND (tp.email IS NULL OR BTRIM(tp.email) = '')
            RETURNING tp.id
        `;
        console.log(`Backfilled ${emailBackfill.length} legacy captain email(s).`);

        const stillMissing = await sql`
            SELECT COUNT(*)::int AS missing_count
            FROM team_players
            WHERE email IS NULL OR BTRIM(email) = ''
        `;
        const missingCount = stillMissing[0]?.missing_count ?? 0;
        console.log(
            missingCount > 0
                ? `Warning: ${missingCount} player row(s) still have no email (they will be handled gracefully at video/admin approval, without a 500).`
                : 'All team_players have a non-empty email.'
        );

        // ── teams (extensions) ──
        console.log('Extending teams table (payment tracking)...');
        // Mercado Pago columns (championship payments). Legacy Stripe columns
        // above are kept for historical records.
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

        // ── championships (extensions) ──
        console.log('Extending championships table (format & prize split)...');
        await sql`
            ALTER TABLE championships ADD COLUMN IF NOT EXISTS format_type VARCHAR(32) NOT NULL DEFAULT 'round_robin';
        `;
        await sql`
            ALTER TABLE championships ADD COLUMN IF NOT EXISTS inscription_fee_cents INT NOT NULL DEFAULT 5000;
        `;
        await sql`
            ALTER TABLE championships ADD COLUMN IF NOT EXISTS premium_split_top3 JSONB NOT NULL DEFAULT '{"first":50,"second":30,"third":20}'::jsonb;
        `;
        await sql`
            ALTER TABLE championships ADD COLUMN IF NOT EXISTS premium_split_top4 JSONB NOT NULL DEFAULT '{"first":50,"second":25,"third":15,"fourth":10}'::jsonb;
        `;
        await sql`
            ALTER TABLE championships ADD COLUMN IF NOT EXISTS split_threshold INT NOT NULL DEFAULT 16;
        `;

        // ── team_videos ──
        console.log('Creating team_videos table...');
        await sql`
            CREATE TABLE IF NOT EXISTS team_videos (
                id SERIAL PRIMARY KEY,
                team_id INT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
                player_id INT NOT NULL REFERENCES team_players(id) ON DELETE CASCADE,
                championship_id INT NOT NULL REFERENCES championships(id) ON DELETE CASCADE,
                blob_url TEXT NOT NULL,
                blob_pathname TEXT UNIQUE NOT NULL,
                duration_seconds INT,
                size_bytes BIGINT,
                mime_type VARCHAR(128),
                status VARCHAR(16) NOT NULL DEFAULT 'pending',
                rejection_reason TEXT,
                reviewed_by INT REFERENCES users(id) ON DELETE SET NULL,
                reviewed_at TIMESTAMPTZ,
                expires_at TIMESTAMPTZ,
                deleted_at TIMESTAMPTZ,
                deletion_reason TEXT,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_team_videos_team_id ON team_videos(team_id);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_team_videos_player_id ON team_videos(player_id);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_team_videos_expires_at ON team_videos(expires_at) WHERE status != 'deleted';`;

        // ── video_consents ──
        console.log('Creating video_consents table...');
        await sql`
            CREATE TABLE IF NOT EXISTS video_consents (
                id SERIAL PRIMARY KEY,
                video_id INT NOT NULL REFERENCES team_videos(id) ON DELETE CASCADE,
                player_id INT NOT NULL REFERENCES team_players(id) ON DELETE CASCADE,
                ip VARCHAR(64),
                user_agent TEXT,
                consent_text_version VARCHAR(64) NOT NULL,
                locale VARCHAR(16) NOT NULL DEFAULT 'pt',
                guardian_declaration BOOLEAN NOT NULL DEFAULT FALSE,
                accepted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
            );
        `;

        // ── championship_matches ──
        console.log('Creating championship_matches table...');
        await sql`
            CREATE TABLE IF NOT EXISTS championship_matches (
                id SERIAL PRIMARY KEY,
                championship_id INT NOT NULL REFERENCES championships(id) ON DELETE CASCADE,
                round_number INT NOT NULL,
                match_number INT NOT NULL,
                team_a_id INT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
                team_b_id INT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
                score_a SMALLINT,
                score_b SMALLINT,
                status VARCHAR(16) NOT NULL DEFAULT 'scheduled',
                scheduled_at TIMESTAMPTZ,
                completed_at TIMESTAMPTZ,
                winner_team_id INT REFERENCES teams(id) ON DELETE SET NULL,
                forfeit_team_id INT REFERENCES teams(id) ON DELETE SET NULL,
                map_results JSONB,
                reported_by INT REFERENCES users(id) ON DELETE SET NULL,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (championship_id, round_number, match_number),
                CHECK (team_a_id <> team_b_id)
            );
        `;

        // ── championship_standings ──
        console.log('Creating championship_standings table...');
        await sql`
            CREATE TABLE IF NOT EXISTS championship_standings (
                id SERIAL PRIMARY KEY,
                championship_id INT NOT NULL REFERENCES championships(id) ON DELETE CASCADE,
                team_id INT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
                wins INT NOT NULL DEFAULT 0,
                losses INT NOT NULL DEFAULT 0,
                map_diff INT NOT NULL DEFAULT 0,
                round_diff INT NOT NULL DEFAULT 0,
                position INT,
                tiebreaker_note TEXT,
                position_override INT,
                updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (championship_id, team_id)
            );
        `;

        // ── audit_logs ──
        console.log('Creating audit_logs table...');
        await sql`
            CREATE TABLE IF NOT EXISTS audit_logs (
                id BIGSERIAL PRIMARY KEY,
                actor_type VARCHAR(16) NOT NULL,
                actor_user_id INT REFERENCES users(id) ON DELETE SET NULL,
                actor_label VARCHAR(255),
                action VARCHAR(128) NOT NULL,
                target_type VARCHAR(64) NOT NULL,
                target_id INT,
                ip VARCHAR(64),
                user_agent TEXT,
                payload JSONB,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON audit_logs(target_type, target_id);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);`;

        // ── vradar_bonuses ──
        console.log('Creating vradar_bonuses table...');
        await sql`
            CREATE TABLE IF NOT EXISTS vradar_bonuses (
                id SERIAL PRIMARY KEY,
                user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                championship_id INT NOT NULL REFERENCES championships(id) ON DELETE CASCADE,
                team_player_id INT REFERENCES team_players(id) ON DELETE SET NULL,
                source VARCHAR(64) NOT NULL,
                granted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMPTZ,
                revoked_at TIMESTAMPTZ,
                revoke_reason TEXT,
                UNIQUE (user_id, championship_id, team_player_id)
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_vradar_bonuses_user_active ON vradar_bonuses(user_id) WHERE revoked_at IS NULL;`;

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

        // Backfill the seeded championship with round-robin format (idempotent)
        console.log('Backfilling vradar-cup-2026 championship format_type...');
        await sql`
            UPDATE championships
            SET format_type = 'round_robin'
            WHERE slug = 'vradar-cup-2026'
              AND COALESCE(format_type, '') <> 'round_robin';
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

// Explicit exit: the postgres.js driver keeps idle connections alive and would
// otherwise hold the process open after the seed completes.
main().then(() => process.exit(0));
