import { registerHooks } from 'node:module';

// Lets native Node tests import the studio's TypeScript the way Vite does:
// "@/…" maps to resources/js, and extensionless relative imports get ".ts".
// Import this file first in a test that loads modules with relative imports
// (for example the Zustand store).
const root = new URL('../../../resources/js/', import.meta.url);

registerHooks({
    resolve(specifier, context, next) {
        if (specifier.startsWith('@/')) return next(new URL(`${specifier.slice(2)}.ts`, root).href, context);
        if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.includes('/resources/js/')
            && !/\.[a-z]+$/i.test(specifier)) {
            return next(new URL(`${specifier}.ts`, context.parentURL).href, context);
        }
        return next(specifier, context);
    },
});

// The store reads and writes browser storage; give Node a memory stand-in.
if (!globalThis.localStorage) {
    const values = new Map();
    globalThis.localStorage = {
        getItem: (key) => (values.has(key) ? values.get(key) : null),
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: (key) => values.delete(key),
        clear: () => values.clear(),
    };
}
globalThis.window ??= globalThis;
