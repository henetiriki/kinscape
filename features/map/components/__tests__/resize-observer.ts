import { vi } from 'vitest';

/** jsdom has no `ResizeObserver`; this one records what it watches. A test stubs it with `vi.stubGlobal` and sends an event with `notify`. */
export const observer = vi.fn(
  class {
    disconnect = vi.fn();
    observe = vi.fn();
  }
);

/** Runs the callback of the first observer that the code made. */
export const notify = () =>
  (observer.mock.calls as unknown as [() => void][])[0]![0]();
