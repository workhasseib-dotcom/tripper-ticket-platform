// Explicit injection tokens: no reliance on emitted decorator metadata (works the same under tsc and Vitest).
export const PG_POOL = Symbol('PG_POOL');
export const API_CONFIG = Symbol('API_CONFIG');
