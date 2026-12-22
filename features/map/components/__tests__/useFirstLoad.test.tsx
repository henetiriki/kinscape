import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useFirstLoad } from '@ks/features/map/components/useFirstLoad';

// NFR-02
describe('useFirstLoad', () => {
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows no card until 500 ms have passed, then the share of files loaded', () => {
    const { result } = renderHook(() => useFirstLoad(false));

    advance(499);
    expect(result.current.percent).toBeUndefined();
    advance(1);
    expect(result.current.percent).toBe(0);
    act(() => result.current.onLoad({ done: 1, total: 4 }));
    expect(result.current.percent).toBe(25);
  });

  it('never shows the card for a map that is ready before the delay', () => {
    const { result } = renderHook(() => useFirstLoad(false));

    act(() => result.current.onLoad('ready'));
    advance(1000);
    expect(result.current.percent).toBeUndefined();
  });

  it('removes the card when the map is ready, and shows none again', () => {
    const { result } = renderHook(() => useFirstLoad(false));

    advance(500);
    act(() => result.current.onLoad({ done: 4, total: 5 }));
    expect(result.current.percent).toBe(80);
    act(() => result.current.onLoad('ready'));
    expect(result.current.percent).toBeUndefined();
    // A Map date change, a layer switch or a return from People leaves the load as it is.
    act(() => result.current.onLoad({ done: 1, total: 5 }));
    expect(result.current.percent).toBeUndefined();
  });

  it('removes the card when the boundary file fails, and shows none on the retry', () => {
    const { rerender, result } = renderHook(
      ({ failed }) => useFirstLoad(failed),
      { initialProps: { failed: false } }
    );

    advance(500);
    expect(result.current.percent).toBe(0);
    rerender({ failed: true });
    expect(result.current.percent).toBeUndefined();
    rerender({ failed: false });
    expect(result.current.percent).toBeUndefined();
  });

  it('clears its timer on unmount', () => {
    const { unmount } = renderHook(() => useFirstLoad(false));

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
