/**
 * Validates that required environment variables are defined.
 * Call this at module level in API routes that need these vars.
 */

const requiredVars = [
    'DATABASE_URL',
    'JWT_SECRET',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'RESEND_API_KEY',
] as const;

type EnvVar = (typeof requiredVars)[number];

const optionalVars = [
    'ADMIN_PASSWORD',
    'VRADAR_DOWNLOAD_URL',
] as const;

export function validateEnv(): Record<EnvVar, string> {
    const missing: string[] = [];

    for (const key of requiredVars) {
        if (!process.env[key]) {
            missing.push(key);
        }
    }

    if (missing.length > 0) {
        throw new Error(
            `Missing required environment variables: ${missing.join(', ')}`
        );
    }

    return Object.fromEntries(
        requiredVars.map((key) => [key, process.env[key]!])
    ) as Record<EnvVar, string>;
}

export function getEnv(key: EnvVar | (typeof optionalVars)[number]): string | undefined {
    return process.env[key];
}
