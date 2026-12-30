import { describe, expect, it } from 'vitest';

import type {
  Point,
  Position,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  CAPE_SHAPES,
  capeAt,
  FORT_BEAUFORT,
  noticeOf,
  PEDDIE,
  positionOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BATHURST,
  CAPE_TOWN,
  CRADOCK,
  GEORGE,
  GRAAFF_REINET,
  MIDDELBURG_CAPE,
  PAARL,
  SOMERSET_EAST,
  STELLENBOSCH,
  SWELLENDAM,
  TULBAGH,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';

const SHAPES = CAPE_SHAPES.filter(
  ({ validFrom }) => validFrom < toDay('1795-09-16')
);

/** The high ground of the town: the simplified coast leaves the harbour at sea. */
const MOSSEL_BAY: Point = { latitude: -34.18, longitude: 22.12 };
/** West of the Liesbeek. */
const RONDEBOSCH: Point = { latitude: -33.963, longitude: 18.47 };

/** The colony at a place on a date: the districts are not the colony. */
const colonyAt = (place: Point | Position, date: string) =>
  capeAt(positionOf(place), date).filter(({ type }) => type === 'colony');

const VOC_CAPE = [{ name: 'VOC Cape', polity: 'cape-colony', type: 'colony' }];
const STELLENBOSCH_DISTRICT = {
  name: 'Stellenbosch',
  polity: 'stellenbosch-district',
  type: 'district',
};
const GRAAFF_REINET_DISTRICT = {
  name: 'Graaff-Reinet',
  polity: 'graaff-reinet-district',
  type: 'district',
};

describe('the VOC Cape', () => {
  // BND-01
  it.each<[string, (Point | Position)[], Point | Position]>([
    ['1652-04-06', [CAPE_TOWN], RONDEBOSCH],
    ['1660-01-01', [RONDEBOSCH], STELLENBOSCH],
    ['1679-12-01', [STELLENBOSCH], PAARL],
    ['1687-10-16', [PAARL], TULBAGH],
    ['1700-07-31', [TULBAGH], SWELLENDAM],
    ['1745-08-31', [SWELLENDAM, MOSSEL_BAY], GEORGE],
    ['1770-02-13', [GRAAFF_REINET], SOMERSET_EAST],
    ['1775-07-11', [SOMERSET_EAST], MIDDELBURG_CAPE],
    ['1778-10-04', [MIDDELBURG_CAPE], BATHURST],
    ['1780-11-14', [BATHURST], PEDDIE],
    ['1786-07-19', [CRADOCK], FORT_BEAUFORT],
  ])(
    'starts a shape on %s with its places inside and outside',
    (date, inside, outside) => {
      expect(SHAPES.map(({ validFrom }) => fromDay(validFrom))).toContain(date);
      for (const place of inside) {
        expect(colonyAt(place, date)).toEqual(VOC_CAPE);
      }
      expect(colonyAt(outside, date)).toEqual([]);
    }
  );

  // BND-01
  it('has 11 shapes, each until the next one, and the last to 1798-07-14', () => {
    expect(SHAPES).toHaveLength(11);
    expect(SHAPES.map(({ validTo }) => validTo)).toEqual([
      ...SHAPES.slice(1).map(({ validFrom }) => validFrom),
      toDay('1798-07-14'),
    ]);
  });

  // MAP-06
  it('gives Stellenbosch and Graaff-Reinet the chain of a click', () => {
    expect(capeAt(positionOf(STELLENBOSCH), '1700-01-01')).toEqual([
      STELLENBOSCH_DISTRICT,
      ...VOC_CAPE,
    ]);
    expect(colonyAt(GRAAFF_REINET, '1700-01-01')).toEqual([]);
    expect(capeAt(positionOf(GRAAFF_REINET), '1790-01-01')).toEqual([
      GRAAFF_REINET_DISTRICT,
      ...VOC_CAPE,
    ]);
  });

  // BND-01
  it('takes Bathurst on 1780-11-14', () => {
    expect(colonyAt(BATHURST, '1780-11-13')).toEqual([]);
    expect(colonyAt(BATHURST, '1780-11-14')).toEqual(VOC_CAPE);
  });

  // MAP-06
  it('names 6 April 1652 as the nearest borders of 1 January 1652', () => {
    expect(noticeOf('1652-01-01')).toBe('6 April 1652');
  });
});
