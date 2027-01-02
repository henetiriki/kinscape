import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import sources from '@ks/data/sources.json' with { type: 'json' };
import {
  areaOf,
  areaOn,
  areaOutside,
  configOf,
  DATA,
  expectHoldsByDay,
  expectInside,
  heldShapeOn,
  holds,
  noteOf,
  shapeOn,
  shapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import mainAreas from '@ks/lib/domain/boundaries/__tests__/main-areas-1910.json' with { type: 'json' };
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
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { readConfigs } from '@ks/scripts/map-shapes.mts';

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
      expectHoldsByDay(polity, place, on, off);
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

const DISTRICTS = [
  BLOEMFONTEIN,
  WINBURG,
  SMITHFIELD_DISTRICT,
  HARRISMITH,
  POTCHEFSTROOM,
  LYDENBURG_DISTRICT,
  ZOUTPANSBERG,
  RUSTENBURG_DISTRICT,
];

/** The day of the Union: the districts are drawn again from it. */
const UNION = '1910-05-31';

/** The shapes of a district that start before the Union and follow another shape with no pause. */
const STEPS = DISTRICTS.flatMap(polity =>
  shapesOf(polity)
    .filter(({ validFrom }) => validFrom < toDay(UNION))
    .flatMap((shape, index, shapes) =>
      index > 0 && shapes[index - 1].validTo === shape.validFrom
        ? [{ before: shapes[index - 1], polity, shape }]
        : []
    )
);

/** Each shape of the eight districts before the Union, the first of each district too. */
const ALL_SHAPES = DISTRICTS.flatMap(polity =>
  shapesOf(polity)
    .filter(({ validFrom }) => validFrom < toDay(UNION))
    .map(shape => ({ polity, shape }))
);

/** Each first day of a shape of the eight districts before the Union. */
const START_DAYS = [
  ...new Set(ALL_SHAPES.map(({ shape }) => fromDay(shape.validFrom))),
].toSorted();

const OVERLAP_KM2 = 1;

/** The shapes of other Polities that this Spec changes by 1 km² or more, with the most that each may change (in km²). The two republics take the Waterberg line of 1857-01-29 (Spec Behaviour 6). The other rows are the estimated line of Thaba 'Nchu and its neighbours (Spec D8 A, "Big:" line of the plan). */
const OTHER_CHANGES = new Map<string, number>([
  ['orange-free-state-republic|1854-03-11', 100],
  ['orange-free-state-republic|1855-10-01', 100],
  ['orange-free-state-republic|1858-10-15', 100],
  ['orange-free-state-republic|1860-02-13', 100],
  ['orange-free-state-republic|1860-04-04', 100],
  ['orange-free-state-republic|1861-12-26', 100],
  ['orange-free-state-republic|1866-03-26', 100],
  ['south-african-republic|1857-01-29', 1600],
  ['tlhaping|1870-08-25', 2],
  ['zoutpansberg|1857-01-29', 1600],
]);

/** The shapes of `main-areas-1910.json` that the Cape and Natal districts of M4.8.19 change on purpose, each with its area in km² after the change. */
const CAPE_NATAL_AREAS = new Map<string, number>([
  ['cape-district|1848-03-08', 913],
  ['cape-district|1910-05-31', 868],
  ['graaff-reinet-district|1837-02-08', 46_153],
  ['graaff-reinet-district|1848-03-08', 39_423],
  ['pietermaritzburg-district|1855-02-01', 8487],
  ['stellenbosch-district|1769-12-01', 35_531],
  ['swellendam-district|1848-03-08', 15_243],
  ['swellendam-district|1855-09-01', 11_410],
  ['weenen-district|1877-01-23', 5249],
]);

/** The shapes of `main-areas-1910.json` that no shape of M4.8.19 starts on any more. */
const CAPE_NATAL_GONE = [
  'durban-district|1853-01-01',
  'durban-district|1860-01-01',
  'graaff-reinet-district|1785-12-13',
  'graaff-reinet-district|1828-01-01',
  'stellenbosch-district|1785-12-13',
  'swellendam-district|1785-12-13',
];

/** The days on which a district may gain more than 100 km² (Spec of M4.8.20, Acceptance checks). */
const GAIN_DAYS: Record<string, string[]> = {
  [BLOEMFONTEIN]: ['1897-01-01'],
  [HARRISMITH]: [],
  [LYDENBURG_DISTRICT]: ['1860-04-04', '1881-08-08'],
  [POTCHEFSTROOM]: ['1852-01-17', '1881-08-08'],
  [RUSTENBURG_DISTRICT]: ['1881-08-08'],
  [SMITHFIELD_DISTRICT]: ['1858-10-15', '1866-04-03'],
  [WINBURG]: ['1848-03-08', '1854-09-13'],
  [ZOUTPANSBERG]: ['1871-07-10', '1881-08-08'],
};

/** The area in km² of the shape of the South African Republic on 1857-01-29 before this Spec. */
const SAR_1857_ON_MAIN = 133_929;

/** Each row of the two tables of the Spec: the district, the first day, the precision and the start kind. */
const KINDS = `
bloemfontein-district 1855-10-01 month event
bloemfontein-district 1858-07-03 day event
bloemfontein-district 1861-02-01 month record
bloemfontein-district 1876-01-01 year record
bloemfontein-district 1884-06-01 month record
bloemfontein-district 1897-01-01 year record
bloemfontein-district 1900-05-24 day event
winburg-district 1844-04-10 day inferred
winburg-district 1854-09-13 day inferred
winburg-district 1858-07-03 day event
winburg-district 1859-11-19 day event
winburg-district 1871-05-01 month record
winburg-district 1876-01-01 year record
winburg-district 1892-01-01 year record
winburg-district 1900-05-24 day event
smithfield-district 1848-03-08 day event
smithfield-district 1871-05-01 month record
smithfield-district 1884-06-01 month record
smithfield-district 1900-05-24 day event
harrismith-district 1871-05-01 month record
harrismith-district 1876-01-01 year record
harrismith-district 1890-01-01 year record
harrismith-district 1900-05-24 day event
potchefstroom-district 1844-04-10 day inferred
potchefstroom-district 1852-11-20 day record
potchefstroom-district 1853-08-08 day record
potchefstroom-district 1866-03-01 month event
potchefstroom-district 1869-11-12 day event
potchefstroom-district 1897-01-01 year record
potchefstroom-district 1900-09-01 day event
lydenburg-district 1853-08-08 day record
lydenburg-district 1872-02-24 day event
lydenburg-district 1900-09-01 day event
lydenburg-district 1902-04-10 day record
zoutpansberg-district 1853-08-08 day record
zoutpansberg-district 1871-07-10 day event
zoutpansberg-district 1900-09-01 day event
rustenburg-district 1852-11-20 day record
rustenburg-district 1866-03-01 month event
rustenburg-district 1872-02-24 day event
rustenburg-district 1897-01-01 year record
rustenburg-district 1900-09-01 day event
`
  .trim()
  .split('\n')
  .map(line => line.split(' '));

/** The shapes of `main` that the Spec removes: a district has no shape that starts on these days. */
const REMOVED: [string, string][] = [
  [BLOEMFONTEIN, '1871-11-04'],
  [BLOEMFONTEIN, '1876-12-11'],
  [BLOEMFONTEIN, '1902-05-31'],
  [WINBURG, '1871-11-04'],
  [WINBURG, '1876-12-11'],
  [HARRISMITH, '1849-05-16'],
  [POTCHEFSTROOM, '1851-01-01'],
  [LYDENBURG_DISTRICT, '1851-01-01'],
  [ZOUTPANSBERG, '1851-01-01'],
  [RUSTENBURG_DISTRICT, '1851-01-01'],
  [LYDENBURG_DISTRICT, '1852-01-17'],
  [ZOUTPANSBERG, '1852-01-17'],
  [RUSTENBURG_DISTRICT, '1852-01-17'],
  ...[POTCHEFSTROOM, LYDENBURG_DISTRICT, ZOUTPANSBERG, RUSTENBURG_DISTRICT].map(
    (polity): [string, string] => [polity, '1902-05-31']
  ),
  ...[SMITHFIELD_DISTRICT, WINBURG, HARRISMITH].map(
    (polity): [string, string] => [polity, '1902-05-31']
  ),
];

/** What a note says, by district and first day (Behaviour 9 of the Spec). */
const NOTE_PHRASES: [string, string, string][] = [
  [BLOEMFONTEIN, '1858-07-03', 'the loser is our estimate'],
  [BLOEMFONTEIN, '1861-02-01', 'the loser is our estimate'],
  [WINBURG, '1858-07-03', 'the loser is our estimate'],
  [SMITHFIELD_DISTRICT, '1871-05-01', 'the loser is our estimate'],
  [POTCHEFSTROOM, '1869-11-12', 'the loser is our estimate'],
  [RUSTENBURG_DISTRICT, '1872-02-24', 'the loser is our estimate'],
  [BLOEMFONTEIN, '1876-01-01', 'The real day is earlier, and no act is known.'],
  [WINBURG, '1876-01-01', 'The real day is earlier, and no act is known.'],
  [WINBURG, '1892-01-01', 'The real day is earlier, and no act is known.'],
  [HARRISMITH, '1876-01-01', 'The real day is earlier, and no act is known.'],
  [
    POTCHEFSTROOM,
    '1897-01-01',
    'The real day is earlier, and no act is known.',
  ],
  [
    LYDENBURG_DISTRICT,
    '1902-04-10',
    'The real day is earlier, and no act is known.',
  ],
  [
    RUSTENBURG_DISTRICT,
    '1897-01-01',
    'The real day is earlier, and no act is known.',
  ],
  [POTCHEFSTROOM, '1900-09-01', 'The border comes from a later source'],
  [LYDENBURG_DISTRICT, '1900-09-01', 'The border comes from a later source'],
  [RUSTENBURG_DISTRICT, '1900-09-01', 'The border comes from a later source'],
  [
    LYDENBURG_DISTRICT,
    '1860-04-04',
    'The Convention of 1881 is the first text with the east line',
  ],
  [
    LYDENBURG_DISTRICT,
    '1860-04-04',
    'a source of 1882 puts De Kaap in Lydenburg',
  ],
  [
    LYDENBURG_DISTRICT,
    '1902-04-10',
    'Proclamation 21 of 1902 names the District of Barberton',
  ],
  [ZOUTPANSBERG, '1910-05-31', 'still gives Pietersburg as the chief town'],
  [
    ZOUTPANSBERG,
    '1910-05-31',
    'did not read Government Notices 247 and 248 of 1902 and Proclamation 194 of 1913',
  ],
  [POTCHEFSTROOM, '1869-11-12', '"the whole district of Bloemhof"'],
  [
    SMITHFIELD_DISTRICT,
    '1858-10-15',
    'No source names the district that got it',
  ],
  [
    BLOEMFONTEIN,
    '1897-01-01',
    '1,058 square miles (2,740 km²), and our estimate is larger',
  ],
];

describe('the rows of the Free State and the Transvaal to 1910', () => {
  // BND-01
  it.each(KINDS)(
    'gives %s on %s the precision %s and the start kind %s, with low confidence',
    (polity, from, precision, startKind) => {
      const shape = configOf(polity, from);

      expect(shape.precision).toBe(precision);
      expect(shape.startKind).toBe(startKind);
      expect(shape.confidence).toBe('low');
    }
  );

  // BND-01
  it.each(REMOVED)('gives %s no shape that starts on %s', (polity, day) => {
    expect(
      shapesOf(polity).map(({ validFrom }) => fromDay(validFrom))
    ).not.toContain(day);
  });

  // BND-01
  it('gives the eight districts no start kind or end kind `unknown` before 1910-05-31', () => {
    expect(
      DATA.boundaries
        .filter(
          ({ polity, validFrom }) =>
            DISTRICTS.includes(polity) && validFrom < toDay(UNION)
        )
        .filter(
          ({ endKind, startKind }) =>
            startKind === 'unknown' || endKind === 'unknown'
        )
        .map(({ polity, validFrom }) => `${polity} ${fromDay(validFrom)}`)
    ).toEqual([]);
  });
});

describe('the land of the Free State and the Transvaal to 1910', () => {
  // BND-11
  it.each(
    STEPS.map(
      step => [step.polity, fromDay(step.shape.validFrom), step] as const
    )
  )(
    'gains at most 100 km² for %s on %s unless the Spec names the day',
    (polity, day, { before, shape }) => {
      const gain = areaOutside(shape, [before]);

      expect(
        gain <= 100 || GAIN_DAYS[polity].includes(day),
        `${gain} km²`
      ).toBe(true);
    }
  );

  // BND-11
  it.each(DISTRICTS.filter(polity => polity !== ZOUTPANSBERG))(
    'changes %s by less than 30 km² between 1910-05-30 and 1910-05-31',
    polity => {
      const before = heldShapeOn(polity, '1910-05-30');
      const after = heldShapeOn(polity, UNION);

      expect(areaOutside(after, [before])).toBeLessThan(30);
      expect(areaOutside(before, [after])).toBeLessThan(30);
    }
  );

  // BND-11
  it('leaves the jump of Zoutpansberg on 1910-05-31', () => {
    expect(
      areaOutside(heldShapeOn(ZOUTPANSBERG, '1910-05-30'), [
        heldShapeOn(ZOUTPANSBERG, UNION),
      ])
    ).toBeGreaterThan(30_000);
  });

  // BND-11
  it('gives the South African Republic 1,300 to 1,600 km² more on 1857-01-29 than before', () => {
    const more =
      areaOn('south-african-republic', '1857-01-29') - SAR_1857_ON_MAIN;

    expect(more).toBeGreaterThan(1300);
    expect(more).toBeLessThan(1600);
  });

  // BND-11
  it.each([
    [BLOEMFONTEIN, 0.4, 0.5],
    [WINBURG, 0.3, 0.4],
    [SMITHFIELD_DISTRICT, 0.15, 0.25],
  ])(
    'takes from %s between %d and %d of its land on 1902-06-20',
    (polity, least, most) => {
      const before = heldShapeOn(polity, '1902-06-19');
      const after = heldShapeOn(polity, '1902-06-20');
      const lost = areaOutside(before, [after]) / areaOn(polity, '1902-06-19');

      expect(lost).toBeGreaterThan(least);
      expect(lost).toBeLessThan(most);
    }
  );

  // BND-11
  it.each(
    ALL_SHAPES.map(
      ({ polity, shape }) => [polity, fromDay(shape.validFrom)] as const
    )
  )('keeps %s on %s inside the land of its parent', (polity, day) => {
    const parent = DATA.parents.find(
      row =>
        row.child === polity &&
        row.validFrom <= toDay(day) &&
        (row.validTo === null || row.validTo > toDay(day))
    )!.parent;

    expectInside(heldShapeOn(polity, day), [heldShapeOn(parent, day)]);
  });

  // BND-11
  it.each(START_DAYS)(
    'leaves an overlap under 1 km² between each two of the eight districts on %s',
    day => {
      const held = DISTRICTS.flatMap(polity => shapeOn(polity, day) ?? []);

      for (const [index, shape] of held.entries()) {
        for (const other of held.slice(index + 1)) {
          expect(
            areaOf(shape) - areaOutside(shape, [other]),
            `${shape.polity} and ${other.polity}`
          ).toBeLessThan(OVERLAP_KM2);
        }
      }
    }
  );

  // BND-11
  it.each([...CAPE_NATAL_AREAS])(
    'gives the land of %s %s km² after M4.8.19, within 1 km²',
    (key, area) => {
      const [polity, day] = key.split('|');

      expect(Math.abs(areaOn(polity, day) - area)).toBeLessThan(OVERLAP_KM2);
    }
  );

  // BND-11
  it.each(CAPE_NATAL_GONE)('starts no shape on %s any more', key => {
    const [polity, day] = key.split('|');

    expect(
      shapesOf(polity).map(({ validFrom }) => fromDay(validFrom))
    ).not.toContain(day);
  });

  // BND-11
  it.each(
    Object.entries(mainAreas).filter(
      ([key]) => !CAPE_NATAL_AREAS.has(key) && !CAPE_NATAL_GONE.includes(key)
    )
  )(
    'changes the land of %s by less than 1 km² against main, but for the named shapes',
    (key, recorded) => {
      const [polity, day] = key.split('|');

      expect(Math.abs(areaOn(polity, day) - recorded)).toBeLessThan(
        OTHER_CHANGES.get(key) ?? OVERLAP_KM2
      );
    }
  );
});

describe('the notes and the sources of the Free State and the Transvaal to 1910', () => {
  // BND-01, NFR-08
  it.each(NOTE_PHRASES)(
    'says in the note of %s on %s: %s',
    (polity, from, words) => {
      expect(noteOf(polity, from)).toContain(words);
    }
  );

  // NFR-08
  it.each([
    'boon-orange-free-state-1885',
    'orange-free-state-sketch-1876',
    'transvaal-proclamations-1900-1902',
    'zar-codex-1894',
  ])('names the source row %s in the note of a shape', id => {
    expect(sources.sources.map(row => row.id)).toContain(id);
    expect(
      readConfigs('.')
        .flatMap(({ shapes }) => shapes)
        .filter(({ cites, source }) => [source, ...(cites ?? [])].includes(id))
    ).not.toHaveLength(0);
  });
});
