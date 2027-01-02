import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import { holds } from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BARBERTON,
  BEERSHEBA,
  BETHLEHEM,
  BOSHOF,
  BRITS,
  BULTFONTEIN,
  EDENBURG,
  FAURESMITH,
  FRANKFORT,
  HEIDELBERG,
  HEILBRON,
  JACOBSDAL,
  KIMBERLEY,
  KROONSTAD,
  KRUGERSDORP,
  LADYBRAND,
  LOUIS_TRICHARDT,
  LYDENBURG,
  MIDDELBURG,
  MODDER_NORTH,
  MODIMOLLE,
  NELSPRUIT,
  OLIFANTS_NORTH,
  PETRUSBURG,
  PHALABORWA,
  POLOKWANE,
  PRETORIA,
  ROUXVILLE,
  RUSTENBURG,
  SCHWEIZER_RENEKE,
  SENEKAL,
  SMITHFIELD,
  THABA_NCHU,
  THABAZIMBI,
  VREDE,
  WEPENER,
  WOLMARANSSTAD,
  ZASTRON,
  ZEERUST,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';

const BLOEMFONTEIN = 'bloemfontein-district';
const WINBURG = 'winburg-district';
const SMITHFIELD_DISTRICT = 'smithfield-district';
const HARRISMITH = 'harrismith-district';
const POTCHEFSTROOM = 'potchefstroom-district';
const LYDENBURG_DISTRICT = 'lydenburg-district';
const ZOUTPANSBERG = 'zoutpansberg-district';
const RUSTENBURG_DISTRICT = 'rustenburg-district';

/** The place at 24.7° S, 27.8° E, which Rustenburg loses to Waterberg. */
const WATERBERG_EAST: Point = { latitude: -24.7, longitude: 27.8 };

/** A district, a place, the days on which the district holds it and the days on which it does not. */
type Place = [string, string, Point, string[], string[]];

/** The test places of the Free State and Transvaal rows of the Spec of M4.8.20. */
const PLACES: Place[] = [
  ['Boshof', WINBURG, BOSHOF, ['1858-07-02'], ['1858-07-03']],
  [
    'the Riet and Modder land',
    BLOEMFONTEIN,
    MODDER_NORTH,
    ['1858-07-02'],
    ['1858-07-03'],
  ],
  ['Jacobsdal', BLOEMFONTEIN, JACOBSDAL, ['1861-01-31'], ['1861-02-01']],
  ['Petrusburg', BLOEMFONTEIN, PETRUSBURG, ['1861-01-31'], ['1861-02-01']],
  ['Fauresmith', BLOEMFONTEIN, FAURESMITH, ['1854-03-10'], ['1854-03-11']],
  ['Ladybrand', BLOEMFONTEIN, LADYBRAND, ['1875-12-31'], ['1876-01-01']],
  [
    'Thaba Nchu',
    BLOEMFONTEIN,
    THABA_NCHU,
    ['1897-01-01', '1902-06-19'],
    ['1896-12-31', '1902-06-20'],
  ],
  ['Edenburg', BLOEMFONTEIN, EDENBURG, ['1902-06-19'], ['1902-06-20']],
  ['Kroonstad', WINBURG, KROONSTAD, ['1859-11-18'], ['1859-11-19']],
  ['Bultfontein', WINBURG, BULTFONTEIN, ['1891-12-31'], ['1892-01-01']],
  ['Senekal', WINBURG, SENEKAL, ['1871-05-01', '1902-06-19'], ['1902-06-20']],
  [
    'Smithfield',
    SMITHFIELD_DISTRICT,
    SMITHFIELD,
    ['1848-03-08'],
    ['1848-03-07'],
  ],
  [
    'Beersheba',
    SMITHFIELD_DISTRICT,
    BEERSHEBA,
    ['1858-10-15', '1910-05-30'],
    ['1858-10-14'],
  ],
  ['Rouxville', SMITHFIELD_DISTRICT, ROUXVILLE, ['1871-04-30'], ['1871-05-01']],
  ['Zastron', SMITHFIELD_DISTRICT, ZASTRON, ['1871-04-30'], ['1871-05-01']],
  ['Wepener', SMITHFIELD_DISTRICT, WEPENER, ['1871-04-30'], ['1871-05-01']],
  ['Bethlehem', HARRISMITH, BETHLEHEM, ['1871-04-30'], ['1871-05-01']],
  ['Heilbron', HARRISMITH, HEILBRON, ['1875-12-31'], ['1876-01-01']],
  ['Frankfort', HARRISMITH, FRANKFORT, ['1889-12-31'], ['1890-01-01']],
  ['Vrede', HARRISMITH, VREDE, ['1889-12-31'], ['1890-01-01']],
  [
    'Rustenburg',
    RUSTENBURG_DISTRICT,
    RUSTENBURG,
    ['1852-11-20', '1910-05-30'],
    ['1852-11-19'],
  ],
  [
    'Rustenburg in Potchefstroom',
    POTCHEFSTROOM,
    RUSTENBURG,
    ['1852-11-19'],
    ['1852-11-20'],
  ],
  [
    'Lydenburg',
    LYDENBURG_DISTRICT,
    LYDENBURG,
    ['1853-08-08', '1860-04-04'],
    ['1853-08-07', '1856-12-17'],
  ],
  [
    'Louis Trichardt',
    ZOUTPANSBERG,
    LOUIS_TRICHARDT,
    ['1853-08-08', '1858-01-01'],
    ['1853-08-07', '1857-01-29'],
  ],
  [
    'Louis Trichardt in Potchefstroom',
    POTCHEFSTROOM,
    LOUIS_TRICHARDT,
    ['1853-08-07'],
    ['1853-08-08'],
  ],
  [
    'Pretoria',
    POTCHEFSTROOM,
    PRETORIA,
    ['1852-01-17'],
    ['1852-11-20', '1855-11-01'],
  ],
  [
    'Pretoria in Rustenburg',
    RUSTENBURG_DISTRICT,
    PRETORIA,
    ['1852-11-20'],
    ['1852-01-17', '1855-11-01'],
  ],
  ['Heidelberg', POTCHEFSTROOM, HEIDELBERG, ['1866-02-28'], ['1866-03-01']],
  ['Nylstroom', ZOUTPANSBERG, MODIMOLLE, ['1866-02-28'], ['1866-03-01']],
  [
    'the land east of the Waterberg',
    RUSTENBURG_DISTRICT,
    WATERBERG_EAST,
    ['1866-02-28'],
    ['1866-03-01'],
  ],
  [
    'Thabazimbi',
    RUSTENBURG_DISTRICT,
    THABAZIMBI,
    ['1852-11-20', '1866-03-01', '1910-05-31'],
    [],
  ],
  [
    'Schweizer-Reneke',
    POTCHEFSTROOM,
    SCHWEIZER_RENEKE,
    ['1869-11-11'],
    ['1869-11-12', '1881-08-08'],
  ],
  [
    'Wolmaransstad',
    POTCHEFSTROOM,
    WOLMARANSSTAD,
    ['1871-10-16', '1881-08-08', '1896-12-31'],
    ['1871-10-17', '1897-01-01'],
  ],
  ['Zeerust', RUSTENBURG_DISTRICT, ZEERUST, ['1872-02-23'], ['1872-02-24']],
  [
    'Middelburg',
    LYDENBURG_DISTRICT,
    MIDDELBURG,
    ['1872-02-23'],
    ['1872-02-24'],
  ],
  [
    'Krugersdorp',
    RUSTENBURG_DISTRICT,
    KRUGERSDORP,
    ['1896-12-31'],
    ['1897-01-01'],
  ],
  ['Brits', RUSTENBURG_DISTRICT, BRITS, ['1896-12-31'], ['1897-01-01']],
  [
    'Nelspruit',
    LYDENBURG_DISTRICT,
    NELSPRUIT,
    ['1860-04-04', '1910-05-30'],
    ['1860-04-03'],
  ],
  [
    'Barberton',
    LYDENBURG_DISTRICT,
    BARBERTON,
    ['1860-04-04', '1902-04-09'],
    ['1902-04-10'],
  ],
  [
    'the land north of the Olifants',
    LYDENBURG_DISTRICT,
    OLIFANTS_NORTH,
    [],
    ['1910-05-30', '1910-05-31'],
  ],
  ['Phalaborwa', ZOUTPANSBERG, PHALABORWA, ['1871-07-10'], ['1871-07-09']],
  ['Polokwane', ZOUTPANSBERG, POLOKWANE, ['1910-05-30'], ['1910-05-31']],
];

describe('the districts of the Free State and the Transvaal to 1910', () => {
  // BND-11
  it.each(PLACES)(
    'gives %s to its district on the days of the Spec, and not on the others (%s)',
    (_name, polity, place, on, off) => {
      for (const day of on) {
        expect(holds(polity, place, day), `${polity} on ${day}`).toBe(true);
      }
      for (const day of off) {
        expect(holds(polity, place, day), `${polity} on ${day}`).toBe(false);
      }
    }
  );

  // BND-11
  it('gives Kimberley to no district from 1858-07-03 to 1871-11-03', () => {
    for (const day of ['1858-07-03', '1871-11-03']) {
      for (const district of [BLOEMFONTEIN, WINBURG]) {
        expect(holds(district, KIMBERLEY, day), `${district} on ${day}`).toBe(
          false
        );
      }
    }
  });
});
