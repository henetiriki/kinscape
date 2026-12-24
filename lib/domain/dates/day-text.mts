import type { Day } from '#ks/lib/domain/boundaries/types.ts';

import { fromDay } from '#ks/lib/domain/boundaries/model.mts';
import { MONTH_NAMES } from '#ks/lib/domain/dates/months.mts';

/** "1 January 1990". */
export const dayText = (day: Day): string => {
  const [year, month, date] = fromDay(day).split('-').map(Number);

  return `${date} ${MONTH_NAMES[month - 1]} ${year}`;
};
