/**
 * Logger stub (fixer B2).
 * Placeholder minimal logger until the shared logger lands — swap in the
 * canonical implementation when available. No other code should depend on
 * anything beyond these methods.
 */

const isProd = process.env.NODE_ENV === 'production';

export const log = {
    error: (...args: unknown[]) => console.error(...args),
    warn: (...args: unknown[]) => console.warn(...args),
    info: (...args: unknown[]) => console.info(...args),
    debug: (...args: unknown[]) => {
        if (!isProd) console.debug(...args);
    },
};
