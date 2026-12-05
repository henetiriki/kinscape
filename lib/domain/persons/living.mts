import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { PersonInput } from '#ks/lib/domain/persons/types.ts';

import { fromDay, toDay } from '#ks/lib/domain/boundaries/model.mts';
import { shiftYears } from '#ks/lib/domain/dates/fuzzy-date.mts';

/** A Person whose latest possible birth is older than this many years is not living. */
export const LIVING_YEARS = 110;

/**
 * A Person is living unless the Tree records a death date or the deceased mark, or the latest
 * possible birth day is more than `LIVING_YEARS` calendar years before `today`.
 */
export const isLiving = (
  { birth, death, deceased }: Pick<PersonInput, 'birth' | 'death' | 'deceased'>,
  today: Day
): boolean => {
  if (death !== undefined || deceased) return false;
  if (birth === undefined) return true;
  const cutoff = toDay(shiftYears(fromDay(today), -LIVING_YEARS));

  return birth.latestDay >= cutoff;
};
