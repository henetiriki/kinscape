import { area } from '@turf/area';
import { featureCollection, multiPolygon } from '@turf/helpers';
import { intersect } from '@turf/intersect';
import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configOf,
  holds,
  shapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  ALIWAL_LAND,
  CALEDON_SOURCE_LAND,
  HERSCHEL,
  KAT_WEST_OF_RIDGE,
  KOKSTAD,
  MASERU,
  MATATIELE,
  ORANGE_NORTH,
  PORT_ST_JOHNS,
  QUTHING,
  RIVER_MOUTH,
  TYUMIE_KEISKAMMA,
  UMZIMKULU,
  ZIBI,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { asDay, fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { current } from '@ks/lib/domain/validity/validity.mts';

const at = (latitude: number, longitude: number): Point => ({
  latitude,
  longitude,
});

/** A place in the Tlokwa ring of Nomansland, east of the Herschel shape. */
const TLOKWA_NOMANSLAND = at(-30.45, 28.75);
/** A place in the ring of Makwai and not in the ring of Matatiele. */
const MAKWAI_RING = at(-30.35, 29.05);
/** A place in the Matatiele location and not in the ring of Makwai. */
const MATATIELE_RING = at(-30.3, 28.65);
/** A place east of the Orange, near Cathcart's open land of 1853. */
const GAIKA_LOCATION = at(-32.55, 27.65);
const CATHCART_TOWN = at(-32.29, 27.14);

const dayBefore = (date: string) => fromDay(asDay(toDay(date) - 1));

const shapeOn = (polity: string, date: string) =>
  current(shapesOf(polity), toDay(date))[0];

type Shape = ReturnType<typeof shapeOn>;

const polygonOf = ({ geometry }: Shape) => multiPolygon(geometry.coordinates);

const km2 = (shape: Shape) => area(polygonOf(shape)) / 1_000_000;

/** The area in km² that two shapes share. */
const sharedKm2 = (a: Shape, b: Shape) => {
  const shared = intersect(featureCollection([polygonOf(a), polygonOf(b)]));

  return shared ? area(shared) / 1_000_000 : 0;
};

const startsOf = (polity: string) =>
  shapesOf(polity).map(({ validFrom }) => fromDay(validFrom));

describe('the area shapes that contradicted their plan', () => {
  // BND-10
  it('holds no land west of the ridge between the Kat and the Tyumie for the Ngqika on 1829-05-01', () => {
    expect(holds('ngqika', KAT_WEST_OF_RIDGE, '1829-05-01')).toBe(false);
    expect(holds('ngqika', TYUMIE_KEISKAMMA, '1829-05-01')).toBe(true);
    expect(
      sharedKm2(
        shapeOn('ngqika', '1829-05-01'),
        shapeOn('cape-colony', '1829-05-01')
      )
    ).toBeLessThan(1);
  });

  // BND-10
  it('draws the Ngqika of 1858-01-01 inside their shape of 1853-03-09', () => {
    const shape = shapeOn('ngqika', '1858-01-01');

    expect(startsOf('ngqika')).toContain('1858-01-01');
    expect(km2(shape)).toBeGreaterThan(100);
    expect(
      km2(shape) - sharedKm2(shape, shapeOn('ngqika', '1853-03-09'))
    ).toBeLessThan(1);
    expect(holds('ngqika', GAIKA_LOCATION, '1858-01-01')).toBe(true);
    expect(holds('ngqika', CATHCART_TOWN, '1858-01-01')).toBe(false);
  });

  // BND-01
  it.each(['mpondo', 'colony-of-natal'])(
    'changes the shape of %s on 1865-09-13 and not on 1866-01-01',
    polity => {
      expect(startsOf(polity)).toContain('1865-09-13');
      expect(startsOf(polity)).not.toContain('1866-01-01');
    }
  );

  // BND-10
  it('holds both banks of the Mzimvubu mouth from 1878-08-31 to 1878-09-30, by the Pondo or by the Transkeian Territories', () => {
    for (
      let day = toDay('1878-08-31');
      day <= toDay('1878-09-30');
      day = asDay(day + 1)
    ) {
      const date = fromDay(day);

      for (const bank of [RIVER_MOUTH, PORT_ST_JOHNS]) {
        expect(
          holds('mpondo', bank, date) ||
            holds('transkeian-territories', bank, date),
          `${bank.longitude} on ${date}`
        ).toBe(true);
      }
    }
    expect(holds('mpondo', RIVER_MOUTH, '1878-09-04')).toBe(false);
    expect(holds('mpondo', PORT_ST_JOHNS, '1878-09-29')).toBe(true);
    expect(holds('mpondo', PORT_ST_JOHNS, '1878-09-30')).toBe(false);
  });

  // BND-10, D5: the land holds on the day before it joins Basutoland, and not on that day.
  it.each([
    ['1869-02-12', ALIWAL_LAND],
    ['1870-04-11', CALEDON_SOURCE_LAND],
    ['1870-06-01', QUTHING],
  ] as const)(
    'holds the land that joins Basutoland on %s for the Basotho on the day before',
    (date, place) => {
      expect(holds('basotho', place, dayBefore(date))).toBe(true);
      expect(holds('basotho', place, '1868-03-12')).toBe(true);
      expect(holds('basotho', place, date)).toBe(false);
    }
  );

  // BND-10
  it('holds no land of Basutoland for the Basotho on 1868-03-12', () => {
    expect(holds('basotho', MASERU, '1868-03-12')).toBe(false);
  });

  // BND-10
  it.each(['1867-01-01', '1883-01-01', '1899-10-11'])(
    'holds no land of the Cape west of the Telle and no land north of the Orange for the Phuthi on %s',
    date => {
      expect(holds('phuthi', QUTHING, date)).toBe(true);
      expect(holds('phuthi', HERSCHEL, date)).toBe(false);
      expect(holds('phuthi', ORANGE_NORTH, date)).toBe(false);
    }
  );

  // BND-10, D6: each Nomansland ring starts on the date of its page, and its note gives the page.
  it.each<[string, Point, string, RegExp]>([
    ['tlokwa', TLOKWA_NOMANSLAND, '1864-01-01', /vol\. 4, p\. 94/],
    ['basotho', ZIBI, '1867-01-01', /vol\. 5, p\. 68/],
    ['basotho', MAKWAI_RING, '1867-09-25', /vol\. 4, pp\. 277 and 278/],
    ['basotho', MATATIELE_RING, '1867-09-25', /vol\. 4, pp\. 277 and 278/],
  ])(
    'starts the Nomansland ring of %s at %j on %s, with its page in the note',
    (polity, place, date, page) => {
      expect(holds(polity, place, dayBefore(date))).toBe(false);
      expect(holds(polity, place, date)).toBe(true);
      expect(configOf(polity, date).note).toMatch(page);
    }
  );

  // BND-10
  it("holds Zibi's location only for the Hlubi on 1873-11-04, and Ludidi's places from 1875-01-01", () => {
    const places = [UMZIMKULU, KOKSTAD, MATATIELE];

    expect(holds('hlubi', ZIBI, '1873-11-04')).toBe(true);
    for (const place of places) {
      expect(holds('hlubi', place, '1873-11-04')).toBe(false);
      expect(holds('hlubi', place, '1874-12-31')).toBe(false);
      expect(holds('hlubi', place, '1875-01-01')).toBe(true);
    }
    expect(configOf('hlubi', '1875-01-01')).toMatchObject({
      precision: 'year',
    });
  });
});
