import { describe, expect, it } from 'vitest';

import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { politiesAt } from '@ks/lib/domain/boundaries/polities-at.mts';
import {
  borderDates,
  boundaryCoverage,
  nearestBorders,
} from '@ks/lib/domain/map/coverage.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

type Position = [number, number];

const DATA = loadAppData();
const SHAPES = DATA.boundaries.filter(({ polity }) => polity === 'cape-colony');

/** [lat, lon] */
const BATHURST: Position = [-33.5047, 26.8222];
const CAPE_TOWN: Position = [-33.9249, 18.4241];
const CRADOCK: Position = [-32.1642, 25.6192];
const FORT_BEAUFORT: Position = [-32.7833, 26.6333];
const GEORGE: Position = [-33.963, 22.4617];
const GRAAFF_REINET: Position = [-32.2522, 24.5308];
const MIDDELBURG: Position = [-31.4941, 24.998];
/** The high ground of the town: the simplified coast leaves the harbour at sea. */
const MOSSEL_BAY: Position = [-34.18, 22.12];
const PAARL: Position = [-33.7274, 18.9706];
const PEDDIE: Position = [-33.195, 27.12];
/** West of the Liesbeek. */
const RONDEBOSCH: Position = [-33.963, 18.47];
const SOMERSET_EAST: Position = [-32.7167, 25.5847];
const STELLENBOSCH: Position = [-33.9321, 18.8602];
const SWELLENDAM: Position = [-34.0226, 20.4417];
const TULBAGH: Position = [-33.285, 19.1378];

const at = ([latitude, longitude]: Position, date: string) =>
  politiesAt({ latitude, longitude }, toDay(date), DATA);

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
        expect(at(place, date)).toEqual(VOC_CAPE);
      }
      expect(at(outside, date)).toEqual([]);
    }
  );

  // BND-01
  it('has 11 shapes, each until the next one, and the last to 1795-09-16', () => {
    const sorted = SHAPES.toSorted((a, b) => a.validFrom - b.validFrom);

    expect(sorted).toHaveLength(11);
    expect(sorted.map(({ validTo }) => validTo)).toEqual([
      ...sorted.slice(1).map(({ validFrom }) => validFrom),
      toDay('1795-09-16'),
    ]);
  });

  // MAP-06
  it('gives Stellenbosch and Graaff-Reinet the chain of a click', () => {
    expect(at(STELLENBOSCH, '1700-01-01')).toEqual(VOC_CAPE);
    expect(at(GRAAFF_REINET, '1700-01-01')).toEqual([]);
    expect(at(GRAAFF_REINET, '1790-01-01')).toEqual(VOC_CAPE);
  });

  // BND-01
  it('takes Bathurst on 1780-11-14', () => {
    expect(at(BATHURST, '1780-11-13')).toEqual([]);
    expect(at(BATHURST, '1780-11-14')).toEqual(VOC_CAPE);
  });

  // MAP-06
  it.each([
    ['1800-01-01', '1795'],
    ['1900-01-01', '1910'],
  ])('names the nearest borders of %s as those of %s', (date, year) => {
    const day = toDay(date);
    const nearest = nearestBorders(
      boundaryCoverage(DATA),
      day,
      toDay('2026-01-01')
    );

    expect(nearest).toBeDefined();
    expect(borderDates(day, nearest!).nearest).toBe(year);
  });
});
