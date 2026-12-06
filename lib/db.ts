import { neon } from '@neondatabase/serverless';
import postgres from 'postgres';

/**
 * Structural type of the DB handle used across the app.
 * Matches the neon() driver surface: a callable tagged template plus
 * `query(text, params)` and `transaction([...] | cb)`.
 */
/**
 * Row shape produced by the DB drivers. Columns and their value types depend
 * on the query being run, so call sites narrow the fields they read.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DbRow = Record<string, any>;

export interface SqlLike {
    <T = DbRow>(
        strings: TemplateStringsArray,
        ...values: unknown[]
    ): Promise<T[]>;
    query: <T = DbRow>(text: string, params?: unknown[]) => Promise<T[]>;
    transaction: {
        (input: Promise<unknown[]>[]): Promise<DbRow[][]>;
        <T>(input: (tx: SqlLike) => Promise<T>): Promise<T>;
    };
}

let _sql: SqlLike | null = null;

/** Neon's HTTP driver only works against neon.tech hosts; anything else (local
 *  Postgres, standalone servers) falls back to the postgres.js driver, wrapped
 *  with a thin neon-compatible surface (`query`/`transaction`). */
/** Minimal surface of the postgres.js client that the wrapper relies on. */
interface PostgresClient {
    unsafe: (text: string, params?: unknown[]) => Promise<unknown[]>;
    begin: <T>(cb: (tx: PostgresClient) => Promise<T>) => Promise<T>;
}

function createClient(url: string): SqlLike {
    let host = '';
    try {
        host = new URL(url).hostname.toLowerCase();
    } catch {
        // malformed URL: let neon surface the error below
    }
    if (host.endsWith('neon.tech')) {
        return neon(url) as unknown as SqlLike;
    }
    return wrapPostgres(postgres(url, { max: 10 }) as unknown as PostgresClient);
}

// ── postgres.js → neon-compatible wrapper ────────────────────────────────
// The app treats `db`...`` results as both promises (awaited directly) and
// query descriptors (passed into `transaction([...])`). neon's driver returns
// query objects with a `then` that executes on await; this wrapper reproduces
// that behaviour on top of postgres.js (`unsafe` + `begin`).

interface QueryDescriptor {
    text: string;
    params: unknown[];
    then: (
        onFulfilled: (rows: unknown[]) => unknown,
        onRejected?: (err: unknown) => unknown,
    ) => Promise<unknown>;
    catch: (onRejected: (err: unknown) => unknown) => Promise<unknown>;
    finally: (onFinally?: () => void) => Promise<unknown>;
}

function buildQuery(
    strings: TemplateStringsArray,
    values: unknown[],
): { text: string; params: unknown[] } {
    const params: unknown[] = [];
    let text = '';
    strings.forEach((part, i) => {
        text += part;
        if (i < values.length) {
            const v = values[i];
            if (v && typeof v === 'object' && (v as QueryDescriptor).text !== undefined) {
                // Nested query descriptor — splice its text/params in place.
                const nested = v as QueryDescriptor;
                text += nested.text;
                params.push(...nested.params);
            } else {
                params.push(v);
                text += `$${params.length}`;
            }
        }
    });
    return { text, params };
}

function makeDescriptor(
    exec: (text: string, params: unknown[]) => Promise<unknown[]>,
    text: string,
    params: unknown[],
): QueryDescriptor {
    const run = () => exec(text, params);
    return {
        text,
        params,
        then: (onFulfilled, onRejected) => run().then(onFulfilled, onRejected),
        catch: (onRejected) => run().catch(onRejected),
        finally: (onFinally) => run().finally(onFinally),
    };
}

function wrapPostgres(db: PostgresClient): SqlLike {
    const exec = (text: string, params: unknown[]) => db.unsafe(text, params);

    const wrapped = ((strings: TemplateStringsArray, ...values: unknown[]) => {
        const q = buildQuery(strings, values);
        return makeDescriptor(exec, q.text, q.params);
    }) as unknown as SqlLike;

    wrapped.query = ((text: string, params: unknown[] = []) =>
        makeDescriptor(exec, text, params)) as unknown as SqlLike['query'];

    wrapped.transaction = (async (input: unknown) => {
        if (typeof input === 'function') {
            return db.begin(async (tx) => {
                return (input as (tx: SqlLike) => Promise<unknown>)(wrapPostgres(tx));
            });
        }
        if (Array.isArray(input)) {
            return db.begin(async (tx) => {
                const results: unknown[][] = [];
                for (const q of input) {
                    const desc = q as QueryDescriptor;
                    results.push(await tx.unsafe(desc.text, desc.params ?? []));
                }
                return results;
            });
        }
        throw new Error('transaction() expects an array of queries or a callback');
    }) as unknown as SqlLike['transaction'];

    return wrapped;
}

export function getSql(): SqlLike {
    if (!_sql) {
        if (!process.env.DATABASE_URL) {
            throw new Error('DATABASE_URL is not defined in environment variables');
        }
        _sql = createClient(process.env.DATABASE_URL);
    }
    return _sql;
}

// Tagged template literal wrapper for backward compatibility
// Usage: sql`SELECT * FROM users WHERE id = ${userId}`
export const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    return getSql()(strings, ...values);
};
