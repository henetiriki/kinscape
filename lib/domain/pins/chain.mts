import type {
  PolityLookup,
  PolityPart,
} from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { Pin } from '#ks/lib/domain/pins/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { fromDay } from '#ks/lib/domain/boundaries/model.mts';
import { politiesOver } from '#ks/lib/domain/boundaries/polities-at.mts';
import { MONTH_NAMES } from '#ks/lib/domain/dates/months.mts';

/** A row of `ChainRows`. `days` is there only if the chain has more than one part. */
export type ChainRow = { days?: string; name: string };

const NONE = 'No boundary known';

/** "1 January 1990". */
const dayText = (day: Day): string => {
  const [year, month, date] = fromDay(day).split('-').map(Number);

  return `${date} ${MONTH_NAMES[month - 1]} ${year}`;
};

/** The first day, and the day before the part ends. */
const daysOf = ({ validFrom, validTo }: PolityPart): string =>
  validTo === null
    ? `From ${dayText(validFrom)}`
    : `${dayText(validFrom)} – ${dayText((validTo - 1) as Day)}`;

/**
 * The Polities over the days of a Pin (PIN-05): its span, or its date if the span is empty. The server
 * computes them on each read, so new boundary data shows with no edit of the Pin.
 */
export const chainOf = (
  pin: Pick<Pin, 'date'>,
  span: Validity,
  place: Pick<Place, 'latitude' | 'longitude'>,
  lookup: PolityLookup
): PolityPart[] =>
  politiesOver(
    place,
    span.validTo !== null && span.validTo <= span.validFrom
      ? { validFrom: pin.date.validFrom, validTo: pin.date.validTo }
      : span,
    lookup
  );

/**
 * The rows of `ChainRows`. One part gives names. More parts give each row its name and days, and a part
 * with no row reads "No boundary known". If no part has a row, the list is empty.
 */
export const chainRowsOf = (parts: readonly PolityPart[]): ChainRow[] => {
  if (parts.every(({ rows }) => rows.length === 0)) {
    return [];
  }

  if (parts.length === 1) {
    return parts[0].rows.map(({ name }) => ({ name }));
  }

  return parts.map(part => ({
    days: daysOf(part),
    name: part.rows.length === 0 ? NONE : part.rows.map(r => r.name).join(', '),
  }));
};

/** The toast after a save. It counts the different names over all parts. */
export const savedText = (parts: readonly PolityPart[]): string => {
  const names = [
    ...new Set(parts.flatMap(({ rows }) => rows.map(r => r.name))),
  ];

  if (names.length === 0) {
    return 'Pin saved. No boundary known on its date';
  }

  return names.length === 1
    ? `Pin saved. ${names[0]}`
    : `Pin saved. ${names.length} polities`;
};
