import { describe, expect, it } from 'vitest';

import {
  configOf,
  heldShapeOn,
  holds,
  noteOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  SUTHERLAND,
  UPPER_ZAK,
} from '@ks/lib/domain/boundaries/__tests__/points';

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
