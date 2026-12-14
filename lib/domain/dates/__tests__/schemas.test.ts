import { describe, expect, it } from 'vitest';

import {
  fuzzyDateText,
  requiredFuzzyDate,
} from '@ks/lib/domain/dates/schemas.mts';

const messages = (result: {
  error?: { issues: { message: string }[] };
}): string[] | undefined => result.error?.issues.map(({ message }) => message);

describe('requiredFuzzyDate', () => {
  it('parses GEDCOM text to a FuzzyDate', () => {
    const result = requiredFuzzyDate.parse(' BET 1848 AND 1852 ');

    expect(result.qualifier).toBe('BET');
    expect(result.earliest).toBe('1848-01-01');
    expect(result.latest).toBe('1852-12-31');
  });

  it.each(['', '   '])('refuses blank text %j', text => {
    expect(requiredFuzzyDate.safeParse(text).success).toBe(false);
  });

  // PIN-04
  it.each(['', '   '])('says required for blank text %j', text => {
    expect(messages(requiredFuzzyDate.safeParse(text))).toEqual(['required']);
  });

  it('refuses a missing value', () => {
    expect(requiredFuzzyDate.safeParse(undefined).success).toBe(false);
  });

  it('refuses text that is not a date', () => {
    expect(requiredFuzzyDate.safeParse('last spring').success).toBe(false);
  });
});

// PIN-04
describe('fuzzyDateText', () => {
  it('parses GEDCOM text to a FuzzyDate', () => {
    expect(fuzzyDateText.parse(' ABT 1850 ')?.qualifier).toBe('ABT');
  });

  it.each(['', '   ', undefined])('gives no date for blank %j', text => {
    expect(fuzzyDateText.parse(text)).toBeUndefined();
  });

  it('gives the error kind as the issue message of text that is not a date', () => {
    const result = fuzzyDateText.safeParse('last spring');

    expect(result.success).toBe(false);
    expect(messages(result)).toEqual(['syntax']);
  });
});
