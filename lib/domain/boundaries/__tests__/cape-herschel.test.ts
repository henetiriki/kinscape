import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configOf,
  DATA,
  expectShapeStart,
  pinDateOf,
  popupNamesAt,
  shapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BARKLY_EAST,
  DORDRECHT,
  ELLIOT,
  HERSCHEL,
  LADY_GREY,
  QUTHING,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { fromDay } from '@ks/lib/domain/boundaries/model.mts';
import { chainOf, chainRowsOf } from '@ks/lib/domain/pins/chain.mts';

const CAPE = 'cape-colony';
const CAPE_NAME = 'Cape Colony (British)';
const LAND = [HERSCHEL, LADY_GREY, BARKLY_EAST];

/** The lines of the north-east border that the shapes of 1853, 1854 and 1859 share with 1866. */
const NORTH_EAST = [
  'orange-zastron',
  'orange-herschel',
  'lesotho-south',
  '-griqualand-east-cape',
  '-transkei-cape',
];

/** The lines from the Orange to the mouth of the Kraai: each shape of the Cape from 1848 has them. */
const ORANGE = [
  'orange-atlantic',
  'orange-meridian',
  'orange-molopo',
  'orange-kheis',
  'orange-douglas-1',
  'orange-douglas-2',
  'orange-griqua-1',
  'orange-griqua-2',
  'orange-bethulie',
  'orange-kraai-1',
  'orange-kraai-2',
];

describe('the Cape with Herschel and Barkly East, 1850 to 1866', () => {
  // BND-01
  it.each(LAND)('shows no Cape at %j on 1850-07-30', place => {
    expect(popupNamesAt(place, '1850-07-30')).toEqual([]);
  });

  // BND-01
  it.each(LAND)('shows the Cape at %j on each date of the Bug', place => {
    for (const date of [
      '1850-07-31',
      '1853-01-01',
      '1854-03-07',
      '1859-07-09',
      '1866-04-16',
    ]) {
      expect(popupNamesAt(place, date), date).toEqual([CAPE_NAME]);
    }
  });

  // BND-01
  it.each([QUTHING, ELLIOT])(
    'keeps %j out of the Cape before 1866-04-17',
    place => {
      expect(popupNamesAt(place, '1850-07-31')).toEqual([]);
      expect(popupNamesAt(place, '1866-04-16')).toEqual([]);
    }
  );

  // BND-01
  it('gives Dordrecht to the Cape on 1853-01-01, and not on the day before', () => {
    expect(popupNamesAt(DORDRECHT, '1852-12-31')).toEqual([]);
    expect(popupNamesAt(DORDRECHT, '1853-01-01')).toEqual([CAPE_NAME]);
  });

  // BND-01
  it('gives a residence at Herschel from 1845 to 1870 no boundary to 1850-07-30, then the Cape with no gap', () => {
    const date = pinDateOf('BET', '1845', '1870');

    expect(
      chainRowsOf(chainOf({ date }, date, HERSCHEL, DATA)).filter(
        ({ type }) => type !== 'Approximate area'
      )
    ).toEqual([
      {
        days: '1 January 1845 – 30 July 1850',
        name: 'No boundary known',
      },
      {
        days: '31 July 1850 – 31 December 1870',
        name: CAPE_NAME,
        type: 'Colony',
      },
    ]);
  });

  // BND-01
  it.each(
    LAND.flatMap(inside =>
      [QUTHING, ELLIOT].map((outside): [Point, Point] => [inside, outside])
    )
  )(
    'starts the shape of 1850-07-31 with %j inside and %j outside',
    (inside, outside) => {
      expectShapeStart(shapesOf(CAPE), ['1850-07-31', CAPE, inside, outside]);
    }
  );

  // BND-01, NFR-08
  it('gives the shape of 1850-07-31 low confidence, the precision day and the source basutoland-records', () => {
    const { confidence, from, parts, precision, source } = configOf(
      CAPE,
      '1850-07-31'
    );

    expect({ confidence, from, parts, precision, source }).toEqual({
      confidence: 'low',
      from: '1850-07-31',
      parts: [['east-london-circle']],
      precision: 'day',
      source: 'basutoland-records',
    });
  });

  // BND-01
  it('runs the shape of 1850-07-31 to the shape of 1853-01-01', () => {
    expect(
      shapesOf(CAPE)
        .filter(({ validFrom }) => fromDay(validFrom) >= '1848-01-14')
        .slice(0, 5)
        .map(
          ({ validFrom, validTo }) =>
            `${fromDay(validFrom)} to ${fromDay(validTo!)}`
        )
    ).toEqual([
      '1848-01-14 to 1850-07-31',
      '1850-07-31 to 1853-01-01',
      '1853-01-01 to 1854-03-07',
      '1854-03-07 to 1859-07-09',
      '1859-07-09 to 1866-04-17',
    ]);
  });

  // BND-01, NFR-08
  it('says in the note of 1850-07-31 who placed the border, and what no text gives', () => {
    const { note } = configOf(CAPE, '1850-07-31');

    expect(note.startsWith('Basutoland Records, vol. 1, p. 313.')).toBe(true);
    for (const text of [
      '31 July 1850',
      'Smith',
      "subject to Her Majesty's confirmation",
      'Wittebergen',
      'Tees',
      '6 December 1861',
      'vol. 2, p. 609',
      'Barkly East',
      'an estimate',
    ]) {
      expect(note).toContain(text);
    }
  });

  // BND-01, NFR-08
  it.each([
    ['1853-01-01', 'year'],
    ['1854-03-07', 'day'],
    ['1859-07-09', 'day'],
  ])(
    'gives the shape of %s the land, and keeps its days, confidence, precision and source',
    (from, precision) => {
      const shape = configOf(CAPE, from);

      expect(shape.note).toContain(
        'The shape also holds the land of Herschel and Barkly East (Basutoland Records, vol. 1, p. 313; vol. 2, p. 609).'
      );
      expect(shape.confidence).toBe('low');
      expect(shape.precision).toBe(precision);
      expect(shape.source).toBe('theal-history-1795');
    }
  );

  // BND-05
  it('draws the north-east border of the four shapes from lines that are on main', () => {
    expect(configOf(CAPE, '1850-07-31').lines).toEqual([
      ...ORANGE,
      ...NORTH_EAST,
      '-stormberg-indwe',
      'stormberg-east',
      'klaas-smits',
      'zwart-kei-klipplaats',
      'klipplaats',
      'katberg-kop',
      'gaga',
      'tyumie',
      'keiskamma',
      'sea-south',
    ]);
    for (const from of ['1853-01-01', '1854-03-07', '1859-07-09']) {
      const { lines } = configOf(CAPE, from);

      expect(lines.slice(0, ORANGE.length + NORTH_EAST.length), from).toEqual([
        ...ORANGE,
        ...NORTH_EAST,
      ]);
      expect(lines[ORANGE.length + NORTH_EAST.length], from).toBe('indwe');
      expect(lines, from).not.toContain('kraai-orange');
      expect(lines, from).not.toContain('stormberg-indwe');
    }
  });
});
