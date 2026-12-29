import { vi } from 'vitest';

/** The router that a component gets from `next/navigation`. */
export const router = { push: vi.fn(), refresh: vi.fn(), replace: vi.fn() };

// A test imports this module before the component, so the mock is in place when it loads.
vi.mock('next/navigation', () => ({ useRouter: () => router }));
