import { afterEach, beforeEach, vi } from 'vitest';

// Mutes console.log and console.error for each test and restores every mock after it.
// A script test calls it in a `describe` or at the top of the file. The messages that the
// script passes to console.error land in `errors`, which is emptied before each test.
export const muteConsole = (errors: string[] = []) => {
  beforeEach(() => {
    errors.length = 0;
    vi.spyOn(console, 'error').mockImplementation((message: string) => {
      errors.push(message);
    });
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
};
