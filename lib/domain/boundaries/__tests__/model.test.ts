import { describe, expect, it } from 'vitest';

import type {
  BoundaryData,
  BoundaryVersion,
  Source,
} from '@ks/lib/domain/boundaries/types';

import { source } from '@ks/lib/domain/boundaries/__tests__/source';
import {
  asDay,
  citedSources,
  fromDay,
  goesOn,
  isWritableDay,
  startKey,
  startsOf,
  toDay,
} from '@ks/lib/domain/boundaries/model.mts';

const dataOf = (
  cited: string[],
  sources: Source[],
  cites: string[] = []
): BoundaryData => ({
  boundaries: cited.map(id => ({ cites, source: id }) as BoundaryVersion),
  names: [],
  parents: [],
  polities: [],
  sources,
  types: [],
});

// NFR-08
describe('citedSources', () => {
  it('keeps the cited rows in the order of the source list', () => {
    const rows = [source('b'), source('a'), source('c')];

    expect(citedSources(dataOf(['c', 'b', 'c'], rows))).toEqual([
      rows[0],
      rows[2],
    ]);
  });

  it('includes a row that a version has only in cites, once', () => {
    const rows = [source('b'), source('a'), source('c')];

    expect(citedSources(dataOf(['a', 'a'], rows, ['c', 'a']))).toEqual([
      rows[1],
      rows[2],
    ]);
  });

  it('drops a cited id that has no row', () => {
    expect(citedSources(dataOf(['x'], [source('a')]))).toEqual([]);
  });
});

describe('day conversion', () => {
  it('counts days since 1652-01-01', () => {
    expect(toDay('1652-01-01')).toBe(0);
    expect(toDay('1652-01-02')).toBe(1);
    expect(toDay('1950-01-01')).toBe(108_842);
  });

  it('round-trips', () => {
    expect(fromDay(toDay('1950-01-01'))).toBe('1950-01-01');
    expect(fromDay(asDay(0))).toBe('1652-01-01');
  });

  it('tells a day that Date can write from one that it cannot', () => {
    expect(isWritableDay(0)).toBe(true);
    expect(isWritableDay(-99_883_000)).toBe(true);
    expect(isWritableDay(-99_950_000)).toBe(false);
    expect(isWritableDay(100_200_000)).toBe(false);
  });
});

// BND-01
describe('startsOf and goesOn', () => {
  const starts = startsOf([
    { polity: 'a', validFrom: asDay(0) },
    { polity: 'b', validFrom: asDay(10) },
  ]);

  it('keys a first day by Polity and day', () => {
    expect(startKey('a', asDay(0))).toBe('a/0');
    expect([...starts]).toEqual(['a/0', 'b/10']);
  });

  it('finds a version of the same Polity that starts on the day', () => {
    expect(goesOn(starts, 'b', asDay(10))).toBe(true);
  });

  it('does not take the start of another Polity or another day', () => {
    expect(goesOn(starts, 'a', asDay(10))).toBe(false);
    expect(goesOn(starts, 'b', asDay(11))).toBe(false);
  });
});
