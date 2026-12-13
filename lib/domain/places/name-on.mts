import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { PlaceName } from '#ks/lib/domain/places/types.ts';

import { toDay } from '#ks/lib/domain/boundaries/model.mts';
import { firstDay, lastDay } from '#ks/lib/domain/dates/fuzzy-date.mts';

type Span = { end: number; start: number };

/** The days that a name runs: its From has no start before it, its To has no end after it (D6, D10). */
const spanOf = ({ from, to }: PlaceName): Span => ({
  end: to ? toDay(lastDay(to.date2 ?? to.date1)) : Infinity,
  start: from ? toDay(firstDay(from.date1)) : -Infinity,
});

/** How far a name is from `day`, and on which side: 0 for a name that ended before, 1 for one that starts after. */
const gapOf = ({ end, start }: Span, day: Day): [number, number] =>
  day < start ? [start - day, 1] : [day - end, 0];

const before = (a: [number, number], b: [number, number]): boolean =>
  a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);

/**
 * The index of the name of a Place on `day` (EXP-04). `names` holds at least one name. Of the names valid on the
 * day, the one with the latest From wins. With none valid, the nearest name wins, and the earlier
 * one on a tie. A tie that remains goes to the first name in the saved order (D17).
 */
export const nameIndexOn = (
  names: readonly PlaceName[],
  day: Day
): { index: number; valid: boolean } => {
  const spans = names.map(spanOf);
  const valid = names.flatMap((_, index) =>
    spans[index].start <= day && day <= spans[index].end ? [index] : []
  );

  if (valid.length > 0) {
    const best = valid.reduce((a, b) =>
      spans[b].start > spans[a].start ? b : a
    );

    return { index: best, valid: true };
  }

  const nearest = names.reduce(
    (best, _, index) =>
      before(gapOf(spans[index], day), gapOf(spans[best], day)) ? index : best,
    0
  );

  return { index: nearest, valid: false };
};

export const nameOn = (
  names: readonly PlaceName[],
  day: Day
): { name: string; valid: boolean } => {
  const { index, valid } = nameIndexOn(names, day);

  return { name: names[index].name, valid };
};
