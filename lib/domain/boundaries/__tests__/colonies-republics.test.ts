import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configOf,
  configShapesOf,
  DATA,
  heldShapeOn,
  holds,
  noteOf,
  shapesOfAny,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BETHULIE,
  BLOEMFONTEIN,
  DOUGLAS,
  KIMBERLEY,
  PHALABORWA,
  PIETERMARITZBURG,
  POLOKWANE,
  PRETORIA,
  SCHWEIZER_RENEKE,
  SUTHERLAND,
  UPPER_ZAK,
  VOLKSRUST,
  ZASTRON,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { politiesAt } from '@ks/lib/domain/boundaries/polities-at.mts';

/** The rows at a place on a date. An area or a district is a Polity too (BND-10). */
const rowsAt = (place: Point, date: string) =>
  politiesAt(place, toDay(date), DATA);

/** The ids of the Polities of level `polity` at a place on a date (#1876 plan D13). */
const polityIdsAt = (place: Point, date: string) =>
  rowsAt(place, date)
    .filter(({ type }) => type !== 'area' && type !== 'district')
    .map(({ polity }) => polity);

describe('the Cape and British Kaffraria', () => {
  // BND-01
  it.each([
    ['1753-12-31', SUTHERLAND, false],
    ['1754-01-01', SUTHERLAND, true],
    ['1764-05-31', UPPER_ZAK, false],
    ['1764-06-01', UPPER_ZAK, true],
  ])('holds the place of %s: %s', (date, place, held) => {
    expect(holds('cape-colony', place, date)).toBe(held);
  });

  // BND-01
  it('gives the steps of 1754 and 1764 their precision and kind', () => {
    expect(configOf('cape-colony', '1754-01-01')).toMatchObject({
      confidence: 'low',
      precision: 'year',
      startKind: 'record',
    });
    expect(configOf('cape-colony', '1764-06-01')).toMatchObject({
      confidence: 'low',
      precision: 'month',
      startKind: 'record',
    });
  });

  // BND-01
  it('names the places of 1761, 1770 and 1775 in the notes of 1745 and 1770', () => {
    expect(noteOf('cape-colony', '1745-08-31')).toMatch(
      /Elephant river.*June 1761 \(p\. 47\)/
    );
    expect(noteOf('cape-colony', '1770-02-13')).toMatch(
      /May 1770 \(p\. 56\).*1775.*Kamiesberg.*Sneeuwberg.*\(p\. 97\)/
    );
  });

  // BND-01
  it.each([
    ['cape-colony', '1848-01-14', 'high', 'event'],
    ['british-kaffraria', '1848-01-14', 'high', 'event'],
    ['cape-colony', '1835-05-10', 'low', 'inferred'],
    ['cape-colony', '1850-07-31', 'low', 'inferred'],
    ['cape-colony', '1854-03-07', 'low', 'inferred'],
    ['british-kaffraria', '1854-03-07', 'low', 'inferred'],
  ])(
    'gives %s on %s the confidence %s and the start kind %s',
    (polity, date, confidence, startKind) => {
      expect(heldShapeOn(polity, date)).toMatchObject({
        confidence,
        startKind,
      });
    }
  );
});

describe('the republics and the treaties', () => {
  // BND-01
  it.each([
    [
      'Bloemfontein',
      '1854-03-10',
      '1854-03-11',
      BLOEMFONTEIN,
      ['orange-river-sovereignty'],
      ['orange-free-state-republic'],
    ],
    [
      'Polokwane',
      '1857-12-31',
      '1858-01-01',
      POLOKWANE,
      ['zoutpansberg'],
      ['south-african-republic'],
    ],
    [
      'Zastron',
      '1858-10-14',
      '1858-10-15',
      ZASTRON,
      ['orange-free-state-republic'],
      [],
    ],
    [
      'Bethulie',
      '1860-02-12',
      '1860-02-13',
      BETHULIE,
      [],
      ['orange-free-state-republic'],
    ],
    [
      'Volksrust',
      '1860-04-03',
      '1860-04-04',
      VOLKSRUST,
      ['orange-free-state-republic'],
      ['south-african-republic'],
    ],
    [
      'Phalaborwa',
      '1871-07-09',
      '1871-07-10',
      PHALABORWA,
      [],
      ['south-african-republic'],
    ],
    [
      'Schweizer-Reneke, the Keate line',
      '1871-10-16',
      '1871-10-17',
      SCHWEIZER_RENEKE,
      ['south-african-republic'],
      [],
    ],
    [
      'Schweizer-Reneke, the Pretoria convention',
      '1881-08-07',
      '1881-08-08',
      SCHWEIZER_RENEKE,
      [],
      ['south-african-republic'],
    ],
    ['Douglas', '1871-10-26', '1871-10-27', DOUGLAS, [], ['griqualand-west']],
    [
      'Kimberley',
      '1871-11-03',
      '1871-11-04',
      KIMBERLEY,
      ['orange-free-state-republic'],
      ['griqualand-west'],
    ],
  ])('moves %s from %s to %s', (_name, before, day, place, was, is) => {
    expect(polityIdsAt(place, before)).toEqual(was);
    expect(polityIdsAt(place, day)).toEqual(is);
  });

  // BND-01
  it('gives Schweizer-Reneke no district while the Keate line holds', () => {
    for (const date of ['1871-10-17', '1881-08-07']) {
      expect(
        rowsAt(SCHWEIZER_RENEKE, date).filter(({ type }) => type === 'district')
      ).toEqual([]);
    }
  });

  // BND-01
  it('starts no shape of the South African Republic or of the Free State on 1870-02-19', () => {
    expect(
      shapesOfAny(['south-african-republic', 'orange-free-state-republic'])
        .map(({ validFrom }) => fromDay(validFrom))
        .filter(date => date === '1870-02-19')
    ).toEqual([]);
  });

  // BND-01, BND-04
  it('gives Natalia and Natal a contested claim from 1843-05-12 to 1843-08-07', () => {
    for (const date of ['1843-05-12', '1843-08-07']) {
      expect(
        rowsAt(PIETERMARITZBURG, date)
          .filter(({ type }) => type !== 'district')
          .map(({ contested, polity }) => [polity, contested])
      ).toEqual([
        ['natalia', true],
        ['colony-of-natal', true],
      ]);
    }
    expect(
      rowsAt(PIETERMARITZBURG, '1843-08-08')
        .filter(({ type }) => type !== 'district')
        .map(({ contested, polity }) => [polity, contested])
    ).toEqual([['colony-of-natal', undefined]]);
  });

  // BND-01, BND-04
  it.each([
    ['1880-12-15', [['british-transvaal', undefined]]],
    [
      '1880-12-16',
      [
        ['south-african-republic', true],
        ['british-transvaal', true],
      ],
    ],
    [
      '1881-08-07',
      [
        ['south-african-republic', true],
        ['british-transvaal', true],
      ],
    ],
    ['1881-08-08', [['south-african-republic', undefined]]],
  ])('gives Pretoria on %s the rows %j', (date, rows) => {
    expect(
      rowsAt(PRETORIA, date)
        .filter(({ type }) => type !== 'district')
        .map(({ contested, polity }) => [polity, contested])
    ).toEqual(rows);
  });

  // BND-01
  it.each([
    ['orange-free-state-republic', '1854-03-11', 'day', 'event'],
    ['orange-river-sovereignty', '1848-02-03', 'day', 'event'],
    ['south-african-republic', '1858-01-01', 'month', 'record'],
    ['orange-free-state-republic', '1858-10-15', 'day', 'event'],
    ['orange-free-state-republic', '1860-02-13', 'day', 'event'],
    ['orange-free-state-republic', '1860-04-04', 'day', 'record'],
    ['south-african-republic', '1871-07-10', 'day', 'event'],
    ['south-african-republic', '1871-10-17', 'day', 'event'],
    ['orange-free-state-republic', '1871-11-04', 'day', 'event'],
    ['griqualand-west', '1871-10-27', 'day', 'event'],
    ['griqualand-west', '1871-11-04', 'day', 'event'],
    ['natalia', '1843-05-12', 'day', 'event'],
    ['british-transvaal', '1880-12-16', 'day', 'event'],
  ])(
    'draws the shape of %s from %s with %s and the start kind %s',
    (polity, from, precision, startKind) => {
      expect(configOf(polity, from)).toMatchObject({ precision, startKind });
      expect(configShapesOf([polity]).map(shape => shape.from)).toContain(from);
    }
  );
});
