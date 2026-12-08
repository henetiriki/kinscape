import type { FuzzyDate } from '#ks/lib/domain/dates/types.ts';
import type { HaloStep } from '#ks/lib/domain/pins/types.ts';

import { fuzzyDateOf } from '#ks/lib/domain/dates/fuzzy-date.mts';

// The most uncertainty days of each step: a day, a month, a year and ABT's 5 years.
const DAY = 1;
const MONTH = 31;
const YEAR = 366;
const NEAR = 2192;

// A date part is `1850`, `1850-03` or `1850-03-15`: the dashes give its precision.
const dashes = (part: string): number => part.split('-').length;

/** The days of the period of the coarser end of `FROM…TO`; on a tie, the period of `date1`. */
const periodDays = ({ date1, date2 }: Pick<FuzzyDate, 'date1' | 'date2'>) => {
  const coarser =
    date2 !== undefined && dashes(date2) < dashes(date1) ? date2 : date1;
  const { earliestDay, latestDay } = fuzzyDateOf('EXACT', coarser);

  return latestDay - earliestDay + 1;
};

const spanDays = ({
  date1,
  date2,
  qualifier,
}: Pick<FuzzyDate, 'date1' | 'date2' | 'qualifier'>) => {
  if (qualifier === 'FROM') {
    return periodDays({ date1, date2 });
  }

  const { earliestDay, latestDay } = fuzzyDateOf(qualifier, date1, date2);

  return latestDay - earliestDay + 1;
};

/**
 * The halo step of a Pin's date (EXP-02), or `undefined` for a date of one day. Only the
 * uncertainty of the date sets the step. The span and the shown days of the Pin do not change it.
 */
export const haloStepOf = (
  date: Pick<FuzzyDate, 'date1' | 'date2' | 'qualifier'>
): HaloStep | undefined => {
  const days = spanDays(date);

  if (days <= DAY) return undefined;
  if (days <= MONTH) return 'month';
  if (days <= YEAR) return 'year';

  return days <= NEAR ? 'near' : 'far';
};
