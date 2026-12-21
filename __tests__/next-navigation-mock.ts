import { vi } from 'vitest';

/** What a test takes for `next/navigation`: a redirect throws, so a test can read its target. */
export const navigationMock = {
  redirect: (to: string): never => {
    throw new Error(`redirect:${to}`);
  },
  // Next's own errors pass through; here that is the redirect.
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith('redirect:')) {
      throw error;
    }
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
};
