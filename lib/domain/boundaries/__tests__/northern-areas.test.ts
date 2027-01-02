import { describe, expect, it } from 'vitest';

import type { Position } from '@ks/lib/domain/boundaries/__tests__/types.ts';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';

import {
  AREAS,
  areasAt,
  DATA,
  dayBefore,
  drawnOf,
  GRIQUATOWN,
  PHILIPPOLIS,
  positionOf,
  rowsAt,
  startsOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  JOHANNESBURG,
  KOKSTAD,
  LULU_MOUNTAINS,
  MOSEGA as MOSEGA_POINT,
  SCHOEMANSDAL,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { AREA_TYPE_TEXT } from '@ks/lib/domain/pins/chain.mts';
import { readConfigs } from '@ks/scripts/map-shapes.mts';

const CAMPBELL: Position = [-28.8, 23.7];
const THABA_NCHU: Position = [-29.2, 26.83];
const TAUNG: Position = [-27.56, 24.75];
const KANYE: Position = [-24.98, 25.35];
const MOSEGA = positionOf(MOSEGA_POINT);
const MAPELAS_MOUNTAIN: Position = [-23.95, 29.05];
const LULU = positionOf(LULU_MOUNTAINS);
const SCHOEMANS = positionOf(SCHOEMANSDAL);

/** The first day of each new shape, and a place inside it. */
const FIRST_DAYS: [string, string, string, Position][] = [
  ['griqua', 'Griqua', '1861-12-26', CAMPBELL],
  ['griqua', 'Griqua', '1862-12-26', GRIQUATOWN],
  ['griqua', 'Griqua', '1863-01-01', [KOKSTAD.latitude, KOKSTAD.longitude]],
  ['koranna', 'Koranna', '1813-07-01', [-27, 24.5]],
  ['koranna', 'Koranna', '1849-12-18', [-28.6, 24.5]],
  ['koranna', 'Koranna', '1862-01-01', [-29.35, 21.15]],
  ['koranna', 'Koranna', '1869-02-19', [-28.54, 24.52]],
  ['great-namaqua', 'Great Namaqua', '1860-01-01', [-21.98, 16.92]],
  ['great-namaqua', 'Great Namaqua', '1870-09-23', [-22.43, 18.97]],
  ['tlhaping', 'Batlapin (Tlhaping)', '1836-01-01', [-30.47, 25.97]],
  ['tlhaping', 'Batlapin (Tlhaping)', '1870-08-25', TAUNG],
  ['rolong', 'Barolong (Rolong)', '1833-12-01', THABA_NCHU],
  ['rolong', 'Barolong (Rolong)', '1841-01-01', [-26.715, 27.1]],
  ['rolong', 'Barolong (Rolong)', '1848-01-01', [-25.78, 25.15]],
  ['rolong', 'Barolong (Rolong)', '1854-01-01', KANYE],
  ['ndebele', 'Matabele (Ndebele)', '1832-09-01', MOSEGA],
  ['ndebele', 'Matabele (Ndebele)', '1838-01-01', [-20.17, 28.58]],
  ['ngwaketse', 'Bangwaketse (Ngwaketse)', '1837-11-01', KANYE],
  ['kwena', 'Bakwena (Kwena)', '1837-11-01', [-24.65, 26.3]],
  ['kwena', 'Bakwena (Kwena)', '1847-01-01', [-24.62, 25.65]],
  ['kwena', 'Bakwena (Kwena)', '1852-09-01', [-24.403, 25.514]],
  ['hurutshe', 'Bahurutsi (Hurutshe)', '1835-01-01', [-29.8, 26.95]],
  ['hurutshe', 'Bahurutsi (Hurutshe)', '1837-11-01', MOSEGA],
  ['pedi', 'Bapedi (Pedi)', '1846-01-01', LULU],
  ['venda', 'Bavenda (Venda)', '1820-01-01', SCHOEMANS],
  ['tsonga', 'Magwamba (Tsonga)', '1836-01-01', [-23.31, 30.71]],
  ['tsonga', 'Magwamba (Tsonga)', '1860-01-01', [-23, 30.2]],
  ['langa-ndebele', 'Bamapela (Langa Ndebele)', '1854-01-01', MAPELAS_MOUNTAIN],
  ['kekana-ndebele', 'Batlou (Kekana Ndebele)', '1836-01-01', [-24.16, 29.18]],
  ['kekana-ndebele', 'Batlou (Kekana Ndebele)', '1867-10-01', MAPELAS_MOUNTAIN],
];

/** The 15 groups. The Little Namaqua has no new shape, and the map draws its one area. */
const GROUPS = new Set([
  ...FIRST_DAYS.map(([polity]) => polity),
  'little-namaqua',
]);
const NEW_GROUPS = [...GROUPS].filter(
  polity =>
    !['great-namaqua', 'griqua', 'koranna', 'little-namaqua'].includes(polity)
);

const NEW_AREAS = AREAS.filter(({ polity }) => GROUPS.has(polity));

/** The shapes of the table of step 2: each has a first day in `FIRST_DAYS`. */
const isNewShape = (polity: string, day: Day) =>
  FIRST_DAYS.some(([id, , date]) => id === polity && toDay(date) === day);

/** The areas of the 15 groups that the map draws on a day, by Polity id. */
const drawn = (date: string) => drawnOf(NEW_AREAS, date);

/** The first day of the first shape of a Polity: `tlhaping` and `rolong` start before 1836. */
const firstDayOf = (polity: string) =>
  startsOf(NEW_AREAS, polity).toSorted()[0]!;

describe('the northern and western African areas to 1871', () => {
  // BND-10, MAP-07
  it.each(
    FIRST_DAYS.map(([, name, date, place]) => [name, date, place] as const)
  )('names %s on %s, then "Approximate area"', (name, date, place) => {
    expect(rowsAt(place as Position, date)).toContainEqual({
      name,
      type: AREA_TYPE_TEXT,
    });
  });

  // BND-10: a shape that starts on a day is one of the Polity.
  it.each(FIRST_DAYS.map(([polity, , date]) => [polity, date]))(
    'starts a shape of %s on %s',
    (polity, date) => {
      expect(startsOf(NEW_AREAS, polity)).toContain(date);
    }
  );

  // BND-01
  it.each(NEW_GROUPS)(
    'draws no %s area the day before its first day',
    polity => {
      const first = firstDayOf(polity);

      expect(drawn(dayBefore(first))).not.toContain(polity);
      expect(drawn(first)).toContain(polity);
    }
  );

  // BND-01
  it('moves the Griqua from Philippolis on 1861-12-26', () => {
    expect(areasAt(PHILIPPOLIS, '1861-12-25')).toContain('griqua');
    expect(areasAt(PHILIPPOLIS, '1861-12-26')).not.toContain('griqua');
  });

  // BND-01
  it('moves the Griqua from Campbell on 1862-12-26', () => {
    expect(areasAt(CAMPBELL, '1862-12-25')).toContain('griqua');
    expect(areasAt(CAMPBELL, '1862-12-26')).not.toContain('griqua');
    expect(areasAt(GRIQUATOWN, '1862-12-26')).toContain('griqua');
  });

  // BND-01
  it.each(['1859-01-01', '1861-12-31'])('draws a Koranna area on %s', date => {
    expect(drawn(date)).toContain('koranna');
  });

  // BND-01
  it('shows the Matabele at Mosega on 1837-10-31, and the Bahurutsi on 1837-11-01', () => {
    expect(rowsAt(MOSEGA, '1837-10-31')).toContainEqual({
      name: 'Matabele (Ndebele)',
      type: AREA_TYPE_TEXT,
    });
    expect(areasAt(MOSEGA, '1837-11-01')).toContain('hurutshe');
    expect(areasAt(MOSEGA, '1837-11-01')).not.toContain('ndebele');
  });

  it('shows no area at Johannesburg on 1850-01-01', () => {
    expect(
      rowsAt([JOHANNESBURG.latitude, JOHANNESBURG.longitude], '1850-01-01')
    ).not.toContainEqual(expect.objectContaining({ type: AREA_TYPE_TEXT }));
  });

  // BND-10
  it('holds the six places of 1860-01-01', () => {
    expect(areasAt(PHILIPPOLIS, '1860-01-01')).toContain('griqua');
    expect(areasAt(THABA_NCHU, '1860-01-01')).toContain('rolong');
    expect(areasAt(TAUNG, '1860-01-01')).toEqual(
      expect.arrayContaining(['rolong', 'tlhaping'])
    );
    expect(areasAt(MOSEGA, '1860-01-01')).toContain('hurutshe');
    expect(areasAt(LULU, '1860-01-01')).toContain('pedi');
    expect(areasAt(SCHOEMANS, '1860-01-01')).toContain('venda');
  });

  // BND-01
  it('draws all 15 groups on 1871-10-26 and on 1871-10-27', () => {
    expect(new Set(drawn('1871-10-26'))).toEqual(GROUPS);
    expect(GROUPS.size).toBe(15);
    expect(new Set(drawn('1871-10-27'))).toEqual(GROUPS);
  });

  // BND-01
  it('gives the Koranna no gap from 1679-01-01 to 1885-12-02', () => {
    const koranna = NEW_AREAS.filter(({ polity }) => polity === 'koranna')
      .toSorted((a, b) => a.validFrom - b.validFrom)
      .map(({ validFrom, validTo }) => [
        fromDay(validFrom),
        validTo === null ? null : fromDay(validTo),
      ]);

    expect(koranna).toContainEqual(['1849-12-18', '1853-10-01']);
    expect(koranna).toContainEqual(['1862-01-01', '1869-02-19']);
    for (const [index, [, to]] of koranna.slice(0, -1).entries()) {
      expect(koranna[index + 1]?.[0]).toBe(to);
    }
  });

  // BND-01, NFR-08
  it('has low confidence, a source row, a note with a page and a precision for each new shape', () => {
    const sources = new Set(DATA.sources.map(({ id }) => id));
    const added = readConfigs('.')
      .flatMap(({ polity, shapes }) =>
        shapes.map(shape => ({ ...shape, polity }))
      )
      .filter(({ from, polity }) => isNewShape(polity, toDay(from)));

    expect(added).toHaveLength(30);
    for (const shape of added) {
      expect(shape.confidence).toBe('low');
      expect(sources.has(shape.source)).toBe(true);
      expect(shape.note).toMatch(/\b(vol\. \d, pp?\.|pp?\.) \d/);
      if (shape.precision !== 'day') {
        expect(shape.note).toContain(`only the ${shape.precision}`);
      }
    }
    const count = (precision: string) =>
      added.filter(shape => shape.precision === precision).length;

    expect([count('day'), count('month'), count('year')]).toEqual([6, 9, 15]);
  });

  // BND-01
  it('cites Stow for the Hurutshe shape of 1837-11-01 and the Kekana shape of 1836-01-01, and Junod for the Tsonga shape of 1860-01-01', () => {
    const cited = NEW_AREAS.filter(({ polity, validFrom }) =>
      isNewShape(polity, validFrom)
    ).map(({ polity, source, validFrom }) => [
      polity,
      fromDay(validFrom),
      source,
    ]);

    expect(cited).toHaveLength(30);
    expect(
      cited
        .filter(([, , source]) =>
          ['junod-life-of-a-tribe', 'stow-native-races'].includes(source)
        )
        .toSorted()
    ).toEqual([
      ['hurutshe', '1837-11-01', 'stow-native-races'],
      ['kekana-ndebele', '1836-01-01', 'stow-native-races'],
      ['tsonga', '1860-01-01', 'junod-life-of-a-tribe'],
    ]);
  });
});
