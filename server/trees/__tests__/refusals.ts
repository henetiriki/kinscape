/** The answers that refuse a call: from a TreeStore, a repository or a server action. */
export const CONFLICT = { error: 'conflict', ok: false } as const;
export const INVALID = { error: 'invalid', ok: false } as const;
export const NOT_FOUND = { error: 'not-found', ok: false } as const;
