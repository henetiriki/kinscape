import { describe, expect, it } from 'vitest';

import type {
  BoundaryData,
  BoundaryVersion,
  Source,
} from '@ks/lib/domain/boundaries/types';

import {
  asDay,
  citedSources,
  fromDay,
  toDay,
} from '@ks/lib/domain/boundaries/model.mts';

const source = (id: string): Source => ({
  attribution: 'a',
  author: 'b',
  dateChecked: '2026-01-01',
  id,
  layer: 'l',
  licence: 'CC0-1.0',
  licenceLink: 'https://example.org',
  processing: 'none',
  title: id,
});

const dataOf = (cited: string[], sources: Source[]): BoundaryData => ({
  boundaries: cited.map(id => ({ source: id }) as BoundaryVersion),
  names: [],
  polities: [],
  sources,
});

describe('citedSources', () => {
  it('keeps the cited rows in the order of the source list', () => {
    const rows = [source('b'), source('a'), source('c')];

    expect(citedSources(dataOf(['c', 'b', 'c'], rows))).toEqual([
      rows[0],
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
});
