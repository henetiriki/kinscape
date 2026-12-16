import { vi } from 'vitest';

/**
 * Mutes each `console` method that logs, and returns the spies. Run `vi.restoreAllMocks()` in
 * `afterEach` to put the methods back.
 */
export const consoleSpies = () =>
  (['error', 'info', 'log', 'warn'] as const).map(method =>
    vi.spyOn(console, method).mockImplementation(() => undefined)
  );
