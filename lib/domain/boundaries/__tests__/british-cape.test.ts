import { describe, expect, it } from 'vitest';

import type { Position } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  at,
  CAPE_DATA,
  CAPE_SHAPES,
  CAPE_TOWN,
  capeAt,
  DATA,
  FORT_BEAUFORT,
  noticeOf,
  PEDDIE,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { politiesOver } from '@ks/lib/domain/boundaries/polities-at.mts';

const BEDFORD: Position = [-32.6819, 26.0897];
const COLESBERG: Position = [-30.7197, 25.0972];
const FRASERBURG: Position = [-31.9147, 21.5117];
const JAMESTOWN: Position = [-31.12, 26.8];
const KING_WILLIAMS_TOWN: Position = [-32.8833, 27.4];
const LADY_GREY: Position = [-30.7131, 27.2139];
const TARKASTAD: Position = [-32.0083, 26.2625];
const VICTORIA_WEST: Position = [-31.4044, 23.1156];

const over = (
  [latitude, longitude]: Position,
  from: string,
  to: string,
  data = DATA
) =>
  politiesOver(
    { latitude, longitude },
    { validFrom: toDay(from), validTo: toDay(to) },
    data
  ).map(({ parents, rows, validFrom, validTo }) => ({
    from: fromDay(validFrom),
    parents: parents.map(({ name, type }) => [name, type]),
    rows: rows.map(({ name, type }) => [name, type]),
    to: validTo === null ? null : fromDay(validTo),
  }));

describe('the Cape from 1795 to 1847', () => {
  // BND-02
  it.each([
    ['1795-09-15', 'VOC Cape'],
    ['1795-09-16', 'British-occupied Cape'],
    ['1803-02-20', 'British-occupied Cape'],
    ['1803-02-21', 'Batavian Cape'],
    ['1806-01-17', 'Batavian Cape'],
    ['1806-01-18', 'Cape Colony (British)'],
    ['1840-01-01', 'Cape Colony (British)'],
  ])('names Cape Town on %s: %s', (date, name) => {
    expect(at(CAPE_TOWN, date)).toEqual([
      { name, polity: 'cape-colony', type: 'colony' },
    ]);
  });

  // BND-01
  it.each<[string, Position[], Position]>([
    ['1798-07-14', [TARKASTAD], FRASERBURG],
    ['1805-02-20', [FRASERBURG], VICTORIA_WEST],
    ['1824-09-09', [VICTORIA_WEST, COLESBERG], BEDFORD],
    ['1825-03-11', [BEDFORD], FORT_BEAUFORT],
    ['1829-04-17', [FORT_BEAUFORT], PEDDIE],
    ['1835-05-10', [PEDDIE], JAMESTOWN],
    ['1835-10-14', [JAMESTOWN], LADY_GREY],
    ['1836-12-05', [PEDDIE], JAMESTOWN],
  ])(
    'starts a shape on %s with its places inside and outside',
    (date, inside, outside) => {
      const cape = ([latitude, longitude]: Position) =>
        at([latitude, longitude], date).filter(
          ({ polity }) => polity === 'cape-colony'
        );

      expect(CAPE_SHAPES.map(({ validFrom }) => fromDay(validFrom))).toContain(
        date
      );
      for (const place of inside) {
        expect(cape(place)).toHaveLength(1);
      }
      expect(cape(outside)).toEqual([]);
    }
  );

  // BND-01, BND-05
  it('has 8 shapes from 1798-07-14 to 1847-12-17, and only the first two are solid', () => {
    const shapes = CAPE_SHAPES.filter(
      ({ validFrom }) => validFrom >= toDay('1798-07-14')
    );

    expect(shapes.map(({ validTo }) => validTo)).toEqual([
      ...shapes.slice(1).map(({ validFrom }) => validFrom),
      toDay('1847-12-17'),
    ]);
    expect(shapes.map(({ confidence }) => confidence)).toEqual([
      'high',
      'high',
      ...Array<string>(6).fill('low'),
    ]);
  });

  // NFR-08
  it('cites the book of Theal that covers each shape', () => {
    expect(
      CAPE_SHAPES.map(({ source, validFrom }) => [
        source,
        validFrom < toDay('1795-09-16'),
      ])
    ).toEqual([
      ...Array.from({ length: 11 }, () => ['theal-history', true]),
      ...Array.from({ length: 8 }, () => ['theal-history-1795', false]),
    ]);
  });

  // BND-01
  it('leaves Peddie on neutral land until 1835-05-10', () => {
    for (const date of ['1820-01-01', '1830-01-01', '1835-05-09']) {
      expect(capeAt(PEDDIE, date), date).toEqual([]);
    }
    expect(at(PEDDIE, '1835-05-10').map(({ name }) => name)).toEqual([
      'Cape Colony (British)',
    ]);
  });

  // BND-03
  it("puts King William's Town in the province under the Cape, to 1836-12-05", () => {
    expect(
      over(KING_WILLIAMS_TOWN, '1835-01-01', '1837-01-01', CAPE_DATA)
    ).toEqual([
      { from: '1835-01-01', parents: [], rows: [], to: '1835-05-10' },
      {
        from: '1835-05-10',
        parents: [['Cape Colony (British)', 'colony']],
        rows: [['Queen Adelaide Province', 'province']],
        to: '1836-12-05',
      },
      { from: '1836-12-05', parents: [], rows: [], to: '1837-01-01' },
    ]);
  });

  // BND-02
  it('gives a residence at Cape Town from 1800 to 1810 the three names, each with its days', () => {
    expect(
      over(CAPE_TOWN, '1800-01-01', '1811-01-01').map(({ from, rows, to }) => [
        rows[0][0],
        from,
        to,
      ])
    ).toEqual([
      ['British-occupied Cape', '1800-01-01', '1803-02-21'],
      ['Batavian Cape', '1803-02-21', '1806-01-18'],
      ['Cape Colony (British)', '1806-01-18', '1811-01-01'],
    ]);
  });

  // MAP-03
  it('gives 1850 no notice, because Natal has borders, and names 1871 as the nearest borders of 1880', () => {
    // A covered day is its own nearest day, so the map shows no notice.
    expect(noticeOf('1850-01-01')).toBe('1 January 1850');
    expect(noticeOf('1880-01-01')).toBe('1871');
    expect(at(CAPE_TOWN, '1850-01-01')).toEqual([]);
  });
});
