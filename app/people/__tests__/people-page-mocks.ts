import { vi } from 'vitest';

import { navigationMock } from '@ks/__tests__/next-navigation-mock';
import {
  adapters,
  jar,
  session,
} from '@ks/app/people/__tests__/people-page-setup';

// A page test imports this module before the page, so the mocks are in place when the page loads.
vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('next/navigation', () => ({ ...navigationMock }));
vi.mock('@ks/server/adapters.mts', () => ({
  appAdapters: () => adapters.current,
}));
vi.mock('@ks/server/auth/current.mts', () => ({
  requireSession: session,
  signOut: vi.fn(),
}));
