import type { BrowserContext } from '@playwright/test';

// Only the `.mts` specs import this file: Playwright loads a module that a `.ts` file imports as
// CommonJS, and an `import` of that module in a `.mts` spec then fails.

/** The cookie that holds the session token. */
export const SESSION_COOKIE = '__Host-kinscape-session';

/** Sets a well-formed token that no session has: it passes the proxy's cookie check and fails the full one. */
export const forgeSession = (context: BrowserContext) =>
  context.addCookies([
    {
      domain: 'localhost',
      httpOnly: true,
      name: SESSION_COOKIE,
      path: '/',
      sameSite: 'Lax',
      secure: true,
      value: 'x'.repeat(43),
    },
  ]);
