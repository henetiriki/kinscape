import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { squareLookup } from '@ks/features/map/__tests__/square-lookup';
import { useChain } from '@ks/features/map/components/useChain';
import {
  BLOEMFONTEIN,
  MASERU,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { boundaryFile } from '@ks/lib/domain/map/features.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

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
    chain.result.current.lookupSource.onData(boundaryFile(DATA, []) as never)
  );

  return chain;
};

// A chain whose polities source failed to load.
const failedChain = () => {
  const { result } = renderHook(() => useChain(asDay(50)));

  act(() => result.current.lookupSource.onError());

  return result;
};

const APP = loadAppData();
const APP_FILE = boundaryFile(APP, []);

// A chain on the file of the app data, on the given ISO date.
const appChain = (isoDate: string) => {
  const chain = renderHook(({ day }) => useChain(day), {
    initialProps: { day: toDay(isoDate) },
  });

  act(() => chain.result.current.lookupSource.onData(APP_FILE as never));

  return chain;
};

describe('useChain', () => {
  // MAP-07
  it('shows the loading bar until the data arrives, then the names at the point', () => {
    const { result } = renderHook(() => useChain(asDay(50)));

    render(<>{result.current.chainAt(INSIDE)}</>);
    screen.getByTestId('loading-bar');

    act(() =>
      result.current.lookupSource.onData(boundaryFile(DATA, []) as never)
    );

    expect(shown(result.current.chainAt(INSIDE))).toBe('Alpha');
  });

  // MAP-07, BND-03
  it('shows the province and the country of Bloemfontein in 1950', () => {
    const { result } = appChain('1950-06-01');

    expect(shown(result.current.chainAt(BLOEMFONTEIN))).toBe(
      'Orange Free StateProvinceUnion of South AfricaCountry'
    );
  });

  // BND-03
  it('shows Basutoland as a Colony and no other row at Maseru in 1950', () => {
    const { result } = appChain('1950-06-01');

    expect(shown(result.current.chainAt(MASERU))).toBe('BasutolandColony');
  });

  // MAP-07
  it('changes the last row when the Map date moves to 31 May 1961', () => {
    const { rerender, result } = appChain('1961-05-30');

    expect(shown(result.current.chainAt(BLOEMFONTEIN))).toContain(
      'Union of South Africa'
    );

    rerender({ day: toDay('1961-05-31') });

    expect(shown(result.current.chainAt(BLOEMFONTEIN))).toContain(
      'Republic of South Africa'
    );
  });

  // MAP-07
  it('says that no boundary is known at sea', () => {
    const { result } = appChain('1950-06-01');

    expect(
      shown(result.current.chainAt({ latitude: -40, longitude: 10 }))
    ).toBe('No boundary known on this date');
  });

  // EXP-04
  it('names only the held Polity for a Farm in the Orange Free State', () => {
    const { result } = appChain('1950-06-01');

    expect(result.current.polityAt(BLOEMFONTEIN)).toBe('Orange Free State');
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
    const result = failedChain();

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

  // BND-10 (#1662 plan D6)
  it('marks the area if the first Polity at the point is an area', () => {
    const base = squareLookup(asDay(10), asDay(100));
    const area = {
      ...base,
      boundaries: [{ ...base.boundaries[0], level: 'area' as const }],
      types: [
        {
          polity: 'a',
          type: 'area' as const,
          validFrom: asDay(10),
          validTo: asDay(100),
        },
      ],
    };
    const { result } = renderHook(() => useChain(asDay(50)));

    act(() =>
      result.current.lookupSource.onData(boundaryFile(area, []) as never)
    );

    expect(result.current.polityAt(INSIDE)).toBe('Alpha, approximate area');
  });

  // MAP-07
  it('gives the district first in the rows and in the place line, though its name sorts after', () => {
    const base = squareLookup(asDay(10), asDay(100));
    const [colony] = base.boundaries;
    const data = {
      ...base,
      boundaries: [
        colony,
        { ...colony, level: 'district' as const, polity: 'z' },
      ],
      names: [
        ...base.names,
        {
          name: 'Zeerust',
          polity: 'z',
          validFrom: asDay(10),
          validTo: asDay(100),
        },
      ],
      types: [
        {
          polity: 'a',
          type: 'colony' as const,
          validFrom: asDay(10),
          validTo: asDay(100),
        },
        {
          polity: 'z',
          type: 'district' as const,
          validFrom: asDay(10),
          validTo: asDay(100),
        },
      ],
    };
    const { result } = renderHook(() => useChain(asDay(50)));

    act(() =>
      result.current.lookupSource.onData(boundaryFile(data, []) as never)
    );

    expect(result.current.polityAt(INSIDE)).toBe('Zeerust, Alpha');
    expect(shown(result.current.chainAt(INSIDE))).toMatch(
      /^Zeerust.*District.*Alpha.*Colony/
    );
  });

  // BND-04
  it('gives both names for a point in a contested area', () => {
    const { result } = appChain('1901-06-01');

    expect(
      result.current.polityAt({ latitude: -25.7479, longitude: 28.2293 })
    ).toBe('South African Republic / Transvaal Colony');
  });

  // MAP-07
  it('reads the new data after a retry', () => {
    const result = failedChain();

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
      result.current.lookupSource.onData(boundaryFile(DATA, []) as never)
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
