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
    const { rerender, result } = renderHook(({ day }) => useChain(day), {
      initialProps: { day: asDay(50) },
    });

    act(() =>
      result.current.lookupSource.onData(polityCollection(DATA) as never)
    );

    expect(shown(result.current.chainAt(OUTSIDE))).toBe(
      'No boundary known on this date'
    );

    rerender({ day: asDay(500) });

    expect(shown(result.current.chainAt(INSIDE))).toBe(
      'No boundary known on this date'
    );
  });

  it('gives the rows of the new Map date', () => {
    const { rerender, result } = renderHook(({ day }) => useChain(day), {
      initialProps: { day: asDay(5) },
    });

    act(() =>
      result.current.lookupSource.onData(polityCollection(DATA) as never)
    );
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
    const { rerender, result } = renderHook(({ day }) => useChain(day), {
      initialProps: { day: asDay(50) },
    });

    act(() =>
      result.current.lookupSource.onData(polityCollection(DATA) as never)
    );

    expect(result.current.polityAt(INSIDE)).toBe('Alpha');
    expect(result.current.polityAt(OUTSIDE)).toBeUndefined();

    rerender({ day: asDay(500) });

    expect(result.current.polityAt(INSIDE)).toBeUndefined();
  });

  it('names the polities source and keeps its handlers between renders', () => {
    const { rerender, result } = renderHook(() => useChain(asDay(50)));
    const first = result.current.lookupSource;

    rerender();

    expect(first.id).toBe('polities');
    expect(result.current.lookupSource).toBe(first);
  });
});
