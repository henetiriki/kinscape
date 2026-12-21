import { vi } from 'vitest';

import { navigationMock } from '@ks/__tests__/next-navigation-mock';

/** The `currentSession` of a page test: it gives the session, or `undefined` for a visitor. */
export const session = vi.fn();

// A page test imports this module before the page, so the mocks are in place when the page loads.
vi.mock('next/navigation', () => ({ ...navigationMock }));
vi.mock('@ks/server/auth/current.mts', () => ({
  currentSession: session,
  signOut: vi.fn(),
}));
