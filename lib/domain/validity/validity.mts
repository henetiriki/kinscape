import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { asDay } from '#ks/lib/domain/boundaries/model.mts';

const endOf = ({ validTo }: Validity): number => validTo ?? Infinity;

/** Whether `day` is in `[validFrom, validTo)`. */
export const isCurrentOn = (validity: Validity, day: Day): boolean =>
  validity.validFrom <= day && day < endOf(validity);

/** How many of `rows` hold `day`. */
export const countOn = (rows: readonly Validity[], day: Day): number =>
  rows.filter(row => isCurrentOn(row, day)).length;

/** The rows whose validity holds `day`. */
export const current = <T extends Validity>(
  rows: readonly T[],
  day: Day
): T[] => rows.filter(row => isCurrentOn(row, day));

/** The days that `rows` hold, as sorted spans. `merge` joins each two spans that touch or overlap. */
export const merge = (rows: readonly Validity[]): Validity[] => {
  const spans: Validity[] = [];
  const sorted = rows
    .map(({ validFrom, validTo }) => ({ validFrom, validTo }))
    .sort((a, b) => a.validFrom - b.validFrom);

  for (const span of sorted) {
    const last = spans.at(-1);

    if (!last || (last.validTo !== null && span.validFrom > last.validTo)) {
      spans.push(span);
    } else if (last.validTo !== null) {
      last.validTo =
        span.validTo === null
          ? null
          : asDay(Math.max(last.validTo, span.validTo));
    }
  }

  return spans;
};

/** Whether two validities share a day. An empty or reversed range shares none. */
export const overlaps = (a: Validity, b: Validity): boolean =>
  Math.max(a.validFrom, b.validFrom) < Math.min(endOf(a), endOf(b));

/** The days that two spans share. Check `overlaps` first: for spans that share none the result is empty or reversed. */
export const common = (a: Validity, b: Validity): Validity => ({
  validFrom: asDay(Math.max(a.validFrom, b.validFrom)),
  validTo:
    a.validTo === null || b.validTo === null
      ? (a.validTo ?? b.validTo)
      : asDay(Math.min(a.validTo, b.validTo)),
});
