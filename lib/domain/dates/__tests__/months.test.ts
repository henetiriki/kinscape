import { describe, expect, it } from 'vitest';

import { MONTH_NAMES } from '@ks/lib/domain/dates/months.mts';

// PIN-04
describe('MONTH_NAMES', () => {
  it('lists the twelve months in calendar order', () => {
    expect(MONTH_NAMES).toEqual([
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ]);
  });
});
