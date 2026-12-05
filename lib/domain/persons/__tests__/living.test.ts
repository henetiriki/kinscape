import { describe, expect, it } from 'vitest';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { parseFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { isLiving } from '@ks/lib/domain/persons/living.mts';

const dateOf = (text: string) => {
  const parsed = parseFuzzyDate(text);

  if (!parsed.ok) throw new Error('setup failed');

  return parsed.value;
};

const death = dateOf('1900');
const today = toDay('2026-12-05');

// PPL-01, NFR-10
describe('isLiving', () => {
  it('is true with no birth date, no death date and no deceased mark', () => {
    expect(isLiving({ deceased: false }, today)).toBe(true);
  });

  it('is false with a death date', () => {
    expect(isLiving({ death, deceased: false }, today)).toBe(false);
  });

  it('is false with the deceased mark', () => {
    expect(isLiving({ deceased: true }, today)).toBe(false);
  });

  it('is false with the deceased mark and a recent birth', () => {
    expect(isLiving({ birth: dateOf('1990'), deceased: true }, today)).toBe(
      false
    );
  });

  it('is false for a birth in 1700', () => {
    expect(isLiving({ birth: dateOf('1700'), deceased: false }, today)).toBe(
      false
    );
  });

  it('is false for a birth before 1900', () => {
    expect(
      isLiving({ birth: dateOf('BEF 1900'), deceased: false }, today)
    ).toBe(false);
  });

  it('is true for a birth about 1915, whose latest day is after the cutoff', () => {
    expect(
      isLiving({ birth: dateOf('ABT 1915'), deceased: false }, today)
    ).toBe(true);
  });

  it('is true for a birth in 1990', () => {
    expect(isLiving({ birth: dateOf('1990'), deceased: false }, today)).toBe(
      true
    );
  });

  it('is true when the latest birth day is the cutoff day', () => {
    expect(
      isLiving({ birth: dateOf('5 DEC 1916'), deceased: false }, today)
    ).toBe(true);
  });

  it('is false when the latest birth day is one day before the cutoff', () => {
    expect(
      isLiving({ birth: dateOf('4 DEC 1916'), deceased: false }, today)
    ).toBe(false);
  });

  it('moves 29 February to 28 February for the cutoff', () => {
    const leapDay = toDay('2024-02-29');

    expect(
      isLiving({ birth: dateOf('28 FEB 1914'), deceased: false }, leapDay)
    ).toBe(true);
    expect(
      isLiving({ birth: dateOf('27 FEB 1914'), deceased: false }, leapDay)
    ).toBe(false);
  });
});
