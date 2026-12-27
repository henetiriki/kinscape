import { describe, expect, it } from 'vitest';

import type { Position } from '@ks/lib/domain/boundaries/__tests__/types.ts';
import type { Pin } from '@ks/lib/domain/pins/types.ts';

import {
  AREAS,
  areasAt,
  DATA,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { chainOf, chainOn, chainRowsOf } from '@ks/lib/domain/pins/chain.mts';

const ALICE: Position = [-32.79, 26.83];
const AMATHOLE: Position = [-32.67, 27.0];
const AMATHOLE_EAST: Position = [-32.62, 27.25];
const BATHURST: Position = [-33.5047, 26.8222];
const BETWEEN_KEI_AND_MTHATHA: Position = [-32.1, 28.5];
const EAST_OF_BUFFALO: Position = [-32.93, 28.0];
const EAST_OF_SUNDAYS: Position = [-33.33, 25.75];
const KEI_COAST: Position = [-32.72, 28.15];
const KENTANI: Position = [-32.51, 28.32];
const LONGKLOOF: Position = [-33.85, 24.2];
const MOUNT_COKE: Position = [-32.99, 27.49];
const MTENTU: Position = [-31.25, 29.8];
const MTHATHA_COAST: Position = [-32.05, 28.9];
const MZIMVUBU_WEST: Position = [-31.6, 29.3];
const PEDDIE: Position = [-33.195, 27.12];
const PEDDIE_COAST: Position = [-33.3, 27.35];
const TSHALUMNA_COAST: Position = [-33.1, 27.6];
const UPPER_KEI: Position = [-31.9, 27.2];
const ZWART_KEI: Position = [-32.15, 26.8];
/** West of the Bushmans, and east of the Sundays. */
const ZUURVELD_WEST: Position = [-33.55, 25.95];

/** The six eastern groups. The Khoekhoe and northern areas, and the shapes from 1847-12-17, have their own tests. */
const EASTERN = new Set([
  'gcaleka',
  'gqunukhwebe',
  'mpondo',
  'ndlambe',
  'ngqika',
  'thembu',
]);

/** The shapes before 1847-12-17. The shapes after it have their own test. */
const EASTERN_AREAS = AREAS.filter(
  ({ polity, validFrom }) =>
    EASTERN.has(polity) && validFrom < toDay('1847-12-17')
);

describe('the African areas to 1847', () => {
  // BND-10
  it.each<[string, string, Position]>([
    ['gcaleka', '1750-01-01', [-32.8, 28.05]],
    ['gcaleka', '1790-01-01', KENTANI],
    ['ngqika', '1775-01-01', AMATHOLE],
    ['ngqika', '1819-10-15', AMATHOLE],
    ['ngqika', '1829-05-01', ALICE],
    ['ngqika', '1835-09-17', AMATHOLE_EAST],
    ['ndlambe', '1799-02-01', BATHURST],
    ['ndlambe', '1812-01-01', PEDDIE],
    ['ndlambe', '1819-01-01', EAST_OF_BUFFALO],
    ['ndlambe', '1822-01-01', MOUNT_COKE],
    ['ndlambe', '1835-09-17', KEI_COAST],
    ['gqunukhwebe', '1775-01-01', PEDDIE],
    ['gqunukhwebe', '1779-01-01', ZUURVELD_WEST],
    ['gqunukhwebe', '1781-07-19', PEDDIE],
    ['gqunukhwebe', '1789-03-01', BATHURST],
    ['gqunukhwebe', '1789-06-01', AMATHOLE],
    ['gqunukhwebe', '1789-07-18', ZUURVELD_WEST],
    ['gqunukhwebe', '1808-01-01', LONGKLOOF],
    ['gqunukhwebe', '1809-10-01', EAST_OF_SUNDAYS],
    ['gqunukhwebe', '1812-01-01', PEDDIE],
    ['gqunukhwebe', '1823-07-01', TSHALUMNA_COAST],
    ['gqunukhwebe', '1826-08-01', PEDDIE_COAST],
    ['gqunukhwebe', '1835-09-01', PEDDIE_COAST],
    ['thembu', '1752-01-01', BETWEEN_KEI_AND_MTHATHA],
    ['thembu', '1790-01-01', MTHATHA_COAST],
    ['thembu', '1827-08-01', ZWART_KEI],
    ['thembu', '1838-01-01', UPPER_KEI],
    ['mpondo', '1752-01-01', MZIMVUBU_WEST],
    ['mpondo', '1838-03-10', MTENTU],
  ])('starts a shape of %s on %s', (polity, date, place) => {
    expect(
      AREAS.filter(area => area.polity === polity).map(({ validFrom }) =>
        fromDay(validFrom)
      )
    ).toContain(date);
    expect(areasAt(place, date)).toContain(polity);
  });

  // BND-01, BND-10
  it('has 29 shapes of low confidence, from 1750 to 1847-12-17', () => {
    expect(EASTERN_AREAS).toHaveLength(29);
    expect(new Set(EASTERN_AREAS.map(({ confidence }) => confidence))).toEqual(
      new Set(['low'])
    );
    expect(Math.min(...EASTERN_AREAS.map(({ validFrom }) => validFrom))).toBe(
      toDay('1750-01-01')
    );
    expect(Math.max(...EASTERN_AREAS.map(({ validTo }) => validTo!))).toBe(
      toDay('1847-12-17')
    );
  });

  // BND-10
  it.each<[Position, string]>([
    [KENTANI, '1751-12-31'],
    [PEDDIE, '1774-12-31'],
    [BATHURST, '1789-02-28'],
    [LONGKLOOF, '1807-12-31'],
    [MTENTU, '1838-03-09'],
    [ZWART_KEI, '1827-07-31'],
  ])('draws no area at %s on %s', (place, date) => {
    expect(areasAt(place, date)).toEqual([]);
  });

  // BND-10: no source places the Gqunukhwebe from 1819 to July 1823.
  it('leaves a gap for the Gqunukhwebe from 1819 to July 1823', () => {
    const active = (date: string) =>
      AREAS.filter(
        ({ polity, validFrom, validTo }) =>
          polity === 'gqunukhwebe' &&
          validFrom <= toDay(date) &&
          toDay(date) < validTo!
      );

    expect(active('1818-12-31')).toHaveLength(1);
    expect(active('1819-01-01')).toEqual([]);
    expect(active('1823-06-30')).toEqual([]);
    expect(active('1823-07-01')).toHaveLength(1);
  });

  // NFR-08
  it('cites a history for each shape', () => {
    expect(
      [...new Set(EASTERN_AREAS.map(({ source }) => source))].toSorted((a, b) =>
        a.localeCompare(b)
      )
    ).toEqual(['cory-rise', 'theal-history', 'theal-history-1795']);
  });

  // MAP-07
  it('names an area for a click inside it', () => {
    const [latitude, longitude] = KENTANI;

    expect(chainOn({ latitude, longitude }, toDay('1800-01-01'), DATA)).toEqual(
      [{ name: 'Galeka (Gcaleka)', type: 'Approximate area' }]
    );
  });

  // PIN-05: the popup of a Pin and the Person panel read these rows.
  it('shows the area of a residence Pin with "Approximate area"', () => {
    const [latitude, longitude] = KENTANI;
    const span = {
      validFrom: toDay('1800-01-01'),
      validTo: toDay('1801-01-01'),
    };
    const date = span as unknown as Pin['date'];

    expect(
      chainRowsOf(chainOf({ date }, span, { latitude, longitude }, DATA))
    ).toEqual([{ name: 'Galeka (Gcaleka)', type: 'Approximate area' }]);
  });
});
