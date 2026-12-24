import { describe, expect, it } from 'vitest';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { dayText } from '@ks/lib/domain/dates/day-text.mts';

describe('dayText', () => {
  it('writes the day, the month name and the year', () => {
    expect(dayText(toDay('1652-04-06'))).toBe('6 April 1652');
    expect(dayText(toDay('1910-05-31'))).toBe('31 May 1910');
  });
});
