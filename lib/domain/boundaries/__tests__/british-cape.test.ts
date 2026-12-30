import { describe, expect, it } from 'vitest';

import type {
  Point,
  Position,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  at,
  CAPE_DATA,
  CAPE_SHAPES,
  CAPE_TOWN,
  capeAt,
  FORT_BEAUFORT,
  KING_WILLIAMS_TOWN,
  over,
  PEDDIE,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BEDFORD,
  COLESBERG,
  FRASERBURG,
  TARKASTAD,
  VICTORIA_WEST,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';

const JAMESTOWN: Position = [-31.12, 26.8];
const LADY_GREY: Position = [-30.7131, 27.2139];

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
    expect(
      at(CAPE_TOWN, date).filter(({ polity }) => polity === 'cape-colony')
    ).toEqual([{ name, polity: 'cape-colony', type: 'colony' }]);
  });

  // BND-01
  it.each<[string, (Point | Position)[], Point | Position]>([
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
      const cape = (place: Point | Position) =>
        at(
          Array.isArray(place) ? place : [place.latitude, place.longitude],
          date
        ).filter(({ polity }) => polity === 'cape-colony');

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
      ({ validFrom }) =>
        validFrom >= toDay('1798-07-14') && validFrom < toDay('1847-12-17')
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
  it('cites the book of Theal that covers each shape, and the Records for the shape of 1850-07-31', () => {
    expect(
      CAPE_SHAPES.filter(
        ({ validFrom }) => validFrom < toDay('1871-10-27')
      ).map(({ source, validFrom }) => [
        source,
        validFrom < toDay('1795-09-16'),
      ])
    ).toEqual([
      ...Array.from({ length: 11 }, () => ['theal-history', true]),
      ...Array.from({ length: 10 }, () => ['theal-history-1795', false]),
      ['basutoland-records', false],
      ...Array.from({ length: 4 }, () => ['theal-history-1795', false]),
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
        rows.at(-1)![0],
        from,
        to,
      ])
    ).toEqual([
      ['British-occupied Cape', '1800-01-01', '1803-02-21'],
      ['Batavian Cape', '1803-02-21', '1806-01-18'],
      ['Cape Colony (British)', '1806-01-18', '1811-01-01'],
    ]);
  });
});
