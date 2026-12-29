import { describe, expect, it } from 'vitest';

import type { Position } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  CAPE_SHAPES,
  CAPE_TOWN,
  capeAt,
  FORT_BEAUFORT,
  noticeOf,
  PEDDIE,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';

const SHAPES = CAPE_SHAPES.filter(
  ({ validFrom }) => validFrom < toDay('1795-09-16')
);

const BATHURST: Position = [-33.5047, 26.8222];
const CRADOCK: Position = [-32.1642, 25.6192];
const GEORGE: Position = [-33.963, 22.4617];
const GRAAFF_REINET: Position = [-32.2522, 24.5308];
const MIDDELBURG: Position = [-31.4941, 24.998];
/** The high ground of the town: the simplified coast leaves the harbour at sea. */
const MOSSEL_BAY: Position = [-34.18, 22.12];
const PAARL: Position = [-33.7274, 18.9706];
/** West of the Liesbeek. */
const RONDEBOSCH: Position = [-33.963, 18.47];
const SOMERSET_EAST: Position = [-32.7167, 25.5847];
const STELLENBOSCH: Position = [-33.9321, 18.8602];
const SWELLENDAM: Position = [-34.0226, 20.4417];
const TULBAGH: Position = [-33.285, 19.1378];

const VOC_CAPE = [{ name: 'VOC Cape', polity: 'cape-colony', type: 'colony' }];

describe('the VOC Cape', () => {
  // BND-01
  it.each<[string, Position[], Position]>([
    ['1652-04-06', [CAPE_TOWN], RONDEBOSCH],
    ['1660-01-01', [RONDEBOSCH], STELLENBOSCH],
    ['1679-12-01', [STELLENBOSCH], PAARL],
    ['1687-10-16', [PAARL], TULBAGH],
    ['1700-07-31', [TULBAGH], SWELLENDAM],
    ['1745-08-31', [SWELLENDAM, MOSSEL_BAY], GEORGE],
    ['1770-02-13', [GRAAFF_REINET], SOMERSET_EAST],
    ['1775-07-11', [SOMERSET_EAST], MIDDELBURG],
    ['1778-10-04', [MIDDELBURG], BATHURST],
    ['1780-11-14', [BATHURST], PEDDIE],
    ['1786-07-19', [CRADOCK], FORT_BEAUFORT],
  ])(
    'starts a shape on %s with its places inside and outside',
    (date, inside, outside) => {
      expect(SHAPES.map(({ validFrom }) => fromDay(validFrom))).toContain(date);
      for (const place of inside) {
        expect(capeAt(place, date)).toEqual(VOC_CAPE);
      }
      expect(capeAt(outside, date)).toEqual([]);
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
    expect(capeAt(STELLENBOSCH, '1700-01-01')).toEqual(VOC_CAPE);
    expect(capeAt(GRAAFF_REINET, '1700-01-01')).toEqual([]);
    expect(capeAt(GRAAFF_REINET, '1790-01-01')).toEqual(VOC_CAPE);
  });

  // BND-01
  it('takes Bathurst on 1780-11-14', () => {
    expect(capeAt(BATHURST, '1780-11-13')).toEqual([]);
    expect(capeAt(BATHURST, '1780-11-14')).toEqual(VOC_CAPE);
  });

  // MAP-06
  it('names 6 April 1652 as the nearest borders of 1 January 1652', () => {
    expect(noticeOf('1652-01-01')).toBe('6 April 1652');
  });
});
