import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { squareLookup } from '@ks/features/map/__tests__/square-lookup';
import { useChain } from '@ks/features/map/components/useChain';
import { asDay } from '@ks/lib/domain/boundaries/model.mts';
import { polityCollection } from '@ks/lib/domain/map/features.mts';

const INSIDE = { latitude: -26, longitude: 28 };
const OUTSIDE = { latitude: -33, longitude: 18 };

const DATA = squareLookup(asDay(10), asDay(100));

const shown = (node: unknown) =>
  render(<>{node as never}</>).container.textContent;

// A chain whose polities source holds the data, on the given Map date.
const loadedChain = (day: number) => {
  const chain = renderHook(({ day: shownDay }) => useChain(shownDay), {
    initialProps: { day: asDay(day) },
  });

  act(() =>
    chain.result.current.lookupSource.onData(polityCollection(DATA) as never)
  );

  return chain;
};

describe('useChain', () => {
  // MAP-07
  it('shows the loading bar until the data arrives, then the names at the point', () => {
    const { result } = renderHook(() => useChain(asDay(50)));

    render(<>{result.current.chainAt(INSIDE)}</>);
    screen.getByTestId('loading-bar');

    act(() =>
      result.current.lookupSource.onData(polityCollection(DATA) as never)
    );

    expect(shown(result.current.chainAt(INSIDE))).toBe('Alpha');
  });

  it('says that no boundary is known at a point that no shape holds, and on a day with none', () => {
    const { rerender, result } = loadedChain(50);

    expect(shown(result.current.chainAt(OUTSIDE))).toBe(
      'No boundary known on this date'
    );

    rerender({ day: asDay(500) });

    expect(shown(result.current.chainAt(INSIDE))).toBe(
      'No boundary known on this date'
    );
  });

  it('gives the rows of the new Map date', () => {
    const { rerender, result } = loadedChain(5);

    expect(shown(result.current.chainAt(INSIDE))).toBe(
      'No boundary known on this date'
    );

    rerender({ day: asDay(50) });
    expect(shown(result.current.chainAt(INSIDE))).toBe('Alpha');
  });

  it('draws no node after a failed load', () => {
    const { result } = renderHook(() => useChain(asDay(50)));

    act(() => result.current.lookupSource.onError());

    expect(result.current.chainAt(INSIDE)).toBeUndefined();
  });

  // EXP-04
  it('gives no Polity name while the data loads or after a failed load', () => {
    const { result } = renderHook(() => useChain(asDay(50)));

    expect(result.current.polityAt(INSIDE)).toBeUndefined();

    act(() => result.current.lookupSource.onError());

    expect(result.current.polityAt(INSIDE)).toBeUndefined();
  });

  // EXP-04
  it('gives the name of the first Polity at the point, or none (D5, D12)', () => {
    const { rerender, result } = loadedChain(50);

    expect(result.current.polityAt(INSIDE)).toBe('Alpha');
    expect(result.current.polityAt(OUTSIDE)).toBeUndefined();

    rerender({ day: asDay(500) });

    expect(result.current.polityAt(INSIDE)).toBeUndefined();
  });

  // MAP-07
  it('reads the new data after a retry', () => {
    const { result } = renderHook(() => useChain(asDay(50)));

    act(() => result.current.lookupSource.onError());
    expect(result.current.failed).toBe(true);
    expect(result.current.attempt).toBe(0);

    act(() => result.current.retry());
    expect(result.current.failed).toBe(false);
    expect(result.current.attempt).toBe(1);
    expect(result.current.lookupSource.attempt).toBe(1);
    render(<>{result.current.chainAt(INSIDE)}</>);
    screen.getByTestId('loading-bar');
    expect(result.current.polityAt(INSIDE)).toBeUndefined();
    act(() =>
      result.current.lookupSource.onData(polityCollection(DATA) as never)
    );
    expect(result.current.polityAt(INSIDE)).toBe('Alpha');
  });

  it('names the polities source and keeps its handlers between renders', () => {
    const { rerender, result } = renderHook(() => useChain(asDay(50)));
    const first = result.current.lookupSource;

    rerender();

    expect(first.id).toBe('polities');
    expect(result.current.lookupSource).toBe(first);
  });
});
