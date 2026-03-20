import { neon, NeonQueryFunction } from '@neondatabase/serverless';

let _sql: NeonQueryFunction<false, false> | null = null;

export function getSql(): NeonQueryFunction<false, false> {
    if (!_sql) {
        if (!process.env.DATABASE_URL) {
            throw new Error('DATABASE_URL is not defined in environment variables');
        }
        _sql = neon(process.env.DATABASE_URL);
    }
    return _sql;
}

// Tagged template literal wrapper for backward compatibility
// Usage: sql`SELECT * FROM users WHERE id = ${userId}`
export const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    return getSql()(strings, ...values);
};
