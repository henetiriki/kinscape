import { describe, expect, it } from 'vitest';

import { parseFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { haloStepOf } from '@ks/lib/domain/pins/uncertainty.mts';

const stepOf = (text: string) => {
  const parsed = parseFuzzyDate(text);

  if (!parsed.ok) {
    throw new Error(`bad date ${text}`);
  }

  return haloStepOf(parsed.value);
};

// EXP-02
describe('haloStepOf', () => {
  it('gives a day no halo', () => {
    expect(stepOf('14 MAR 1850')).toBeUndefined();
  });

  it.each([
    ['MAR 1850', 'month'],
    ['1850', 'year'],
    ['ABT 1850', 'near'],
    ['BET 1848 AND 1852', 'near'],
    ['BEF 1850', 'far'],
    ['AFT 1850', 'far'],
  ])('gives %s the step %s', (text, step) => {
    expect(stepOf(text)).toBe(step);
  });

  it('uses the period of the coarser end of FROM…TO', () => {
    expect(stepOf('FROM 1840 TO 1855')).toBe('year');
    expect(stepOf('FROM 1 JAN 1840 TO 31 DEC 1855')).toBeUndefined();
    expect(stepOf('FROM MAR 1840 TO 1855')).toBe('year');
    expect(stepOf('FROM 1840 TO 5 MAR 1855')).toBe('year');
    expect(stepOf('FROM 5 MAR 1840 TO MAR 1855')).toBe('month');
  });

  it('uses the period of date1 for a FROM date with no date2', () => {
    expect(haloStepOf({ date1: '1850', qualifier: 'FROM' })).toBe('year');
  });

  it.each([
    ['BET 14 MAR 1850 AND 15 MAR 1850', 'month'],
    ['BET 1 MAR 1850 AND 31 MAR 1850', 'month'],
    ['BET 1 MAR 1850 AND 1 APR 1850', 'year'],
    ['BET 1 JAN 1852 AND 31 DEC 1852', 'year'],
    ['BET 1 JAN 1852 AND 1 JAN 1853', 'near'],
    ['BET 1855 AND 1860', 'near'],
    ['BET 1 JAN 1855 AND 1 JAN 1861', 'far'],
  ])('puts the span %s in the step %s', (text, step) => {
    expect(stepOf(text)).toBe(step);
  });

  it('puts each limit in its step', () => {
    expect(stepOf('FEB 1851')).toBe('month');
    expect(stepOf('1851')).toBe('year');
    expect(stepOf('1852')).toBe('year');
  });
});
