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

  it('puts each limit in its step', () => {
    expect(stepOf('FEB 1851')).toBe('month');
    expect(stepOf('1851')).toBe('year');
    expect(stepOf('1852')).toBe('year');
  });
});
