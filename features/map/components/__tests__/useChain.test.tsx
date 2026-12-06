import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { BoundaryData } from '@ks/lib/domain/boundaries/types.ts';

import { useChain } from '@ks/features/map/components/useChain';
import { asDay } from '@ks/lib/domain/boundaries/model.mts';
import { polityCollection } from '@ks/lib/domain/map/features.mts';

const SQUARE = [
  [
    [
      [27, -27],
      [29, -27],
      [29, -25],
      [27, -25],
      [27, -27],
    ],
  ],
];
const INSIDE = { latitude: -26, longitude: 28 };
const OUTSIDE = { latitude: -33, longitude: 18 };

const DATA: BoundaryData = {
  boundaries: [
    {
      confidence: 'high',
      contested: false,
      file: 'f',
      geometry: { coordinates: SQUARE, type: 'MultiPolygon' },
      level: 'polity',
      polity: 'a',
      source: 's',
      validFrom: asDay(10),
      validTo: asDay(100),
    },
  ],
  names: [
    { name: 'Alpha', polity: 'a', validFrom: asDay(10), validTo: asDay(100) },
  ],
  polities: [],
  sources: [],
};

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

  it('names the polities source and keeps its handlers between renders', () => {
    const { rerender, result } = renderHook(() => useChain(asDay(50)));
    const first = result.current.lookupSource;

    rerender();

    expect(first.id).toBe('polities');
    expect(result.current.lookupSource).toBe(first);
  });
});
