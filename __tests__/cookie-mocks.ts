import { beforeEach, vi } from 'vitest';

/** The cookie jar that `cookies()` returns. A test sets the session cookie with `jar.get`. */
export const jar = { get: vi.fn() };
/** The adapters that `appAdapters()` returns. A test sets them to its own sessions and store. */
export const adapters = { current: undefined as unknown };

// The factories run when the code under test first imports the module, after this file ran.
// A test file gets the mocks if it imports this file, or a file that imports it, before that code.
vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('@ks/server/adapters.mts', () => ({
  appAdapters: () => adapters.current,
}));

beforeEach(() => {
  vi.clearAllMocks();
});
