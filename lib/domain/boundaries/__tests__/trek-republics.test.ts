import { describe, expect, it } from 'vitest';

import type { Place } from '@ks/lib/domain/places/types.ts';

import { DATA } from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BARBERTON,
  BETHLEHEM,
  FICKSBURG,
  OHRIGSTAD,
  POTCHEFSTROOM,
  PRETORIA,
  TAUNG,
  TREK,
  WINBURG,
  ZEERUST,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  politiesAt,
  politiesOver,
} from '@ks/lib/domain/boundaries/polities-at.mts';
import { AREA_TYPE_TEXT, chainOn } from '@ks/lib/domain/pins/chain.mts';
import { readConfigs } from '@ks/scripts/map-shapes.mts';

type Point = Pick<Place, 'latitude' | 'longitude'>;

/** The rows of the Trek republics at a place on a day. The other Polities and the areas are not in it. */
const trekRowsAt = (point: Point, date: string) =>
  politiesAt(point, toDay(date), DATA).filter(({ polity }) =>
    TREK.includes(polity)
  );

const trekAt = (point: Point, date: string): string[] =>
  trekRowsAt(point, date).map(({ name }) => name);

const SHAPES = DATA.boundaries
  .filter(({ polity }) => TREK.includes(polity))
  .toSorted((a, b) => a.validFrom - b.validFrom);

const CONFIGS = readConfigs('.')
  .filter(({ polity }) => TREK.includes(polity))
  .flatMap(({ shapes }) => shapes)
  .toSorted((a, b) => a.from.localeCompare(b.from));

describe('the first Trek republics from 1837 to 1852', () => {
  // MAP-06
  it('gives the popup of Winburg in 1840 as a Republic with no parent', () => {
    expect(
      chainOn(WINBURG, toDay('1840-01-01'), DATA)
        .filter(({ type }) => type !== AREA_TYPE_TEXT)
        .map(({ name, type }) => [name, type])
    ).toEqual([['Winburg', 'Republic']]);
  });

  // BND-01
  it.each<[Point, string, string[]]>([
    [WINBURG, '1837-06-05', []],
    [WINBURG, '1837-06-06', ['Winburg']],
    [POTCHEFSTROOM, '1838-10-31', []],
    [POTCHEFSTROOM, '1838-11-01', ['Potchefstroom']],
    [OHRIGSTAD, '1844-12-31', []],
    [OHRIGSTAD, '1845-01-01', ['Winburg-Potchefstroom']],
    [WINBURG, '1848-02-02', ['Winburg-Potchefstroom']],
    [WINBURG, '1848-02-03', []],
    [POTCHEFSTROOM, '1852-01-16', ['Winburg-Potchefstroom']],
    [POTCHEFSTROOM, '1852-01-17', []],
  ])('names %j on %s: %j', (point, date, names) => {
    expect(trekAt(point, date)).toEqual(names);
  });

  // BND-02
  it('names two republics on 1844-04-09 and their union on 1844-04-10', () => {
    expect(trekAt(WINBURG, '1844-04-09')).toEqual(['Winburg']);
    expect(trekAt(POTCHEFSTROOM, '1844-04-09')).toEqual(['Potchefstroom']);
    expect(trekAt(WINBURG, '1844-04-10')).toEqual(['Winburg-Potchefstroom']);
    expect(trekAt(POTCHEFSTROOM, '1844-04-10')).toEqual([
      'Winburg-Potchefstroom',
    ]);
  });

  // BND-01
  it.each<[string, string, Point, Point]>([
    ['1837-06-06', 'winburg', BETHLEHEM, FICKSBURG],
    ['1838-11-01', 'potchefstroom', ZEERUST, TAUNG],
    ['1844-04-10', 'winburg-potchefstroom', PRETORIA, OHRIGSTAD],
    ['1845-01-01', 'winburg-potchefstroom', OHRIGSTAD, BARBERTON],
    ['1848-02-03', 'winburg-potchefstroom', OHRIGSTAD, BETHLEHEM],
  ])(
    'starts the shape of %s (%s) with a place inside and one outside',
    (date, polity, inside, outside) => {
      const idsAt = (point: Point) =>
        trekRowsAt(point, date).map(row => row.polity);

      expect(SHAPES.map(({ validFrom }) => fromDay(validFrom))).toContain(date);
      expect(idsAt(inside)).toContain(polity);
      expect(idsAt(outside)).not.toContain(polity);
    }
  );

  // BND-02
  it('gives a residence at Winburg from 1836 to 1850 its four parts', () => {
    const parts = politiesOver(
      WINBURG,
      { validFrom: toDay('1836-01-01'), validTo: toDay('1851-01-01') },
      DATA
    ).map(({ rows }) =>
      rows.filter(({ polity }) => TREK.includes(polity)).map(({ name }) => name)
    );

    // An area can start or end inside a republic, so two next parts can name the same republic.
    expect(
      parts.filter(
        (names, index) =>
          index === 0 || names.join() !== parts[index - 1].join()
      )
    ).toEqual([[], ['Winburg'], ['Winburg-Potchefstroom'], []]);
  });

  // BND-05
  it('draws each shape dashed, with the dates of the Spec', () => {
    expect(SHAPES.map(({ confidence }) => confidence)).toEqual(
      Array<string>(5).fill('low')
    );
    expect(
      SHAPES.map(
        ({ polity, validFrom, validTo }) =>
          `${polity} ${fromDay(validFrom)} to ${validTo === null ? 'the end' : fromDay(validTo)}`
      )
    ).toEqual([
      'winburg 1837-06-06 to 1844-04-10',
      'potchefstroom 1838-11-01 to 1844-04-10',
      'winburg-potchefstroom 1844-04-10 to 1845-01-01',
      'winburg-potchefstroom 1845-01-01 to 1848-02-03',
      'winburg-potchefstroom 1848-02-03 to 1852-01-17',
    ]);
  });

  // BND-01, NFR-08
  it('cites Theal for each shape with a page, and names the precision', () => {
    expect(CONFIGS.map(({ precision }) => precision)).toEqual([
      'day',
      'month',
      'day',
      'year',
      'day',
    ]);
    expect(CONFIGS.map(({ source }) => source)).toEqual(
      Array<string>(5).fill('theal-history-1795')
    );
    expect(
      CONFIGS.map(({ note }) => /\bvol\. \d, pp?\. \d/.test(note))
    ).toEqual(Array<boolean>(5).fill(true));
  });

  // BND-01
  it('says in the notes what Theal gives only, and what is an estimate', () => {
    const [winburg, potchefstroom, , escarpment] = CONFIGS;

    expect(winburg.note).toContain('September 1840');
    expect(potchefstroom.note).toContain('only the month');
    expect(potchefstroom.note).toContain('September 1840');
    expect(potchefstroom.note).toContain('south of the Vaal (vol. 2, p. 327)');
    expect(escarpment.note).toContain('only the year');
    expect(escarpment.note).toContain('is an estimate');
  });
});
