import { neon } from '@neondatabase/serverless';

// Lazy initialization to avoid build-time errors when DATABASE_URL is not set
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _sql: any = null;

export function getSql() {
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
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const sql = (strings: TemplateStringsArray, ...values: any[]) => {
    return getSql()(strings, ...values);
};
