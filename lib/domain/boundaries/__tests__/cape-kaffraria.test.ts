import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import type { Position } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  at,
  CAPE_DATA,
  CAPE_SHAPES,
  CAPE_TOWN,
  capeAt,
  DATA,
  KING_WILLIAMS_TOWN,
  noticeOf,
  over,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import { fromDay } from '@ks/lib/domain/boundaries/model.mts';

const COFIMVABA: Position = [-32.0, 27.58];
const EAST_LONDON: Position = [-33.0153, 27.9116];
const FLATS: Position = [-32.4, 27.05];
const GONUBIE: Position = [-32.9333, 28.0333];
const KENTANI: Position = [-32.5167, 28.3167];
const PRIESKA: Position = [-29.6641, 22.7479];
const QUEENSTOWN: Position = [-31.8976, 26.8753];
const STUTTERHEIM: Position = [-32.5667, 27.4167];

const KAFFRARIA = 'british-kaffraria';
const KAFFRARIA_ROW = {
  name: 'British Kaffraria',
  polity: KAFFRARIA,
  type: 'colony',
};
const CAPE_ROW = {
  name: 'Cape Colony (British)',
  polity: 'cape-colony',
  type: 'colony',
};

const KAFFRARIA_SHAPES = DATA.boundaries
  .filter(({ polity }) => polity === KAFFRARIA)
  .toSorted((a, b) => a.validFrom - b.validFrom);

const holds = (polity: string, place: Position, date: string) =>
  at(place, date).some(row => row.polity === polity);

/** [from, confidence, a place inside, a place outside] */
type Case = [string, string, Position, Position];

const CAPE_CASES: Case[] = [
  ['1847-12-17', 'high', PRIESKA, QUEENSTOWN],
  ['1848-01-14', 'low', EAST_LONDON, GONUBIE],
  ['1853-01-01', 'low', QUEENSTOWN, COFIMVABA],
  ['1854-03-07', 'low', FLATS, STUTTERHEIM],
  ['1859-07-09', 'low', QUEENSTOWN, EAST_LONDON],
  ['1866-04-17', 'low', KING_WILLIAMS_TOWN, KENTANI],
];

const KAFFRARIA_CASES: Case[] = [
  ['1847-12-23', 'high', KING_WILLIAMS_TOWN, QUEENSTOWN],
  ['1848-01-14', 'low', KING_WILLIAMS_TOWN, EAST_LONDON],
  ['1854-03-07', 'low', STUTTERHEIM, FLATS],
  ['1859-07-09', 'low', EAST_LONDON, FLATS],
  ['1860-10-26', 'high', EAST_LONDON, FLATS],
];

const config = (name: string) =>
  JSON.parse(readFileSync(`data/shapes/${name}.json`, 'utf8')) as {
    shapes: { from: string; note: string; precision: string; source: string }[];
  };

describe('the Cape and British Kaffraria from 1847 to 1871', () => {
  // MAP-06
  it('names Cape Town in 1850 as a colony of the Cape', () => {
    expect(at(CAPE_TOWN, '1850-01-01')).toEqual([CAPE_ROW]);
  });

  // BND-01
  it("shows no colony at King William's Town on 1847-12-22, then British Kaffraria with no parent", () => {
    expect(capeAt(KING_WILLIAMS_TOWN, '1847-12-22')).toEqual([]);
    expect(capeAt(KING_WILLIAMS_TOWN, '1847-12-23')).toEqual([KAFFRARIA_ROW]);
    expect(
      over(KING_WILLIAMS_TOWN, '1847-12-23', '1847-12-24', CAPE_DATA)[0].parents
    ).toEqual([]);
  });

  // BND-01
  it("moves King William's Town from British Kaffraria to the Cape on 1866-04-17", () => {
    expect(capeAt(KING_WILLIAMS_TOWN, '1866-04-16')).toEqual([KAFFRARIA_ROW]);
    expect(capeAt(KING_WILLIAMS_TOWN, '1866-04-17')).toEqual([CAPE_ROW]);
  });

  // BND-01
  it.each(CAPE_CASES)(
    'starts a Cape shape on %s with its place inside and its place outside',
    (date, confidence, inside, outside) => {
      const shape = CAPE_SHAPES.find(
        ({ validFrom }) => fromDay(validFrom) === date
      );

      expect(shape?.confidence).toBe(confidence);
      expect(holds('cape-colony', inside, date)).toBe(true);
      expect(holds('cape-colony', outside, date)).toBe(false);
    }
  );

  // BND-01
  it.each(KAFFRARIA_CASES)(
    'starts a shape of British Kaffraria on %s with its place inside and its place outside',
    (date, confidence, inside, outside) => {
      const shape = KAFFRARIA_SHAPES.find(
        ({ validFrom }) => fromDay(validFrom) === date
      );

      expect(shape?.confidence).toBe(confidence);
      expect(holds(KAFFRARIA, inside, date)).toBe(true);
      expect(holds(KAFFRARIA, outside, date)).toBe(false);
    }
  );

  // BND-01
  it('holds East London in turn for British Kaffraria and the Cape and back', () => {
    expect(
      ['1848-01-13', '1848-01-14', '1859-07-08', '1859-07-09'].map(date =>
        capeAt(EAST_LONDON, date).map(({ name }) => name)
      )
    ).toEqual([
      ['British Kaffraria'],
      ['Cape Colony (British)'],
      ['Cape Colony (British)'],
      ['British Kaffraria'],
    ]);
  });

  // BND-01
  it('puts Queenstown in the Cape from 1853-01-01', () => {
    expect(capeAt(QUEENSTOWN, '1852-12-31')).toEqual([]);
    expect(capeAt(QUEENSTOWN, '1853-01-01')).toEqual([CAPE_ROW]);
  });

  // BND-01
  it("gives a residence at King William's Town from 1845 to 1870 the colony of each span", () => {
    expect(
      over(KING_WILLIAMS_TOWN, '1845-01-01', '1870-01-01', CAPE_DATA)
    ).toEqual([
      { from: '1845-01-01', parents: [], rows: [], to: '1847-12-23' },
      {
        from: '1847-12-23',
        parents: [],
        rows: [['British Kaffraria', 'colony']],
        to: '1866-04-17',
      },
      {
        from: '1866-04-17',
        parents: [],
        rows: [['Cape Colony (British)', 'colony']],
        to: '1870-01-01',
      },
    ]);
  });

  // BND-01
  it('gives each new shape a note with a volume and a page, a precision, and the source of Theal', () => {
    const shapes = [
      ...config('cape-colony').shapes.filter(
        ({ from }) => from >= '1847-12-17'
      ),
      ...config(KAFFRARIA).shapes,
    ];

    expect(shapes).toHaveLength(11);
    for (const { note, precision, source } of shapes) {
      expect(note).toMatch(/^Theal, vol\. \d, pp?\. \d+/);
      expect(precision).toBe(note.includes('only the year') ? 'year' : 'day');
      expect(source).toBe('theal-history-1795');
    }
  });

  // BND-01
  it('says that the shape of 1853-01-01 gives only the year', () => {
    const shape = config('cape-colony').shapes.find(
      ({ from }) => from === '1853-01-01'
    );

    expect(shape?.precision).toBe('year');
    expect(shape?.note).toContain('only the year');
  });

  // MAP-03
  it('names 1871 as the nearest borders of 1880, and gives 1850 its own day', () => {
    expect(noticeOf('1880-01-01')).toBe('1871');
    // A day with borders is its own nearest day, so the map shows no notice.
    expect(noticeOf('1850-01-01')).toBe('1 January 1850');
  });
});
