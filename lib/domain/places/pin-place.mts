import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { NamedPlace, PlaceName } from '#ks/lib/domain/places/types.ts';

import { shortFuzzyDate } from '#ks/lib/domain/dates/fuzzy-date-text.mts';
import { nameIndexOn } from '#ks/lib/domain/places/name-on.mts';

/** The span of a name that is not valid on the Map date: "1820–2021", "from c. 1850" or "to 2021". */
const spanText = ({ from, to }: PlaceName): string => {
  if (from && to) return `${shortFuzzyDate(from)}–${shortFuzzyDate(to)}`;

  // A name with no From and no To is valid on each day, so this name has one of them.
  return from ? `from ${shortFuzzyDate(from)}` : `to ${shortFuzzyDate(to!)}`;
};

/**
 * The Place line of a Pin popup on `day` (EXP-04): the name, and its span when no name is valid on
 * the day. It is `undefined` before the Places load and for a Place with no name.
 */
export const pinPlaceOn = (
  places: readonly NamedPlace[] | undefined,
  placeId: NamedPlace['id'],
  day: Day
): { name: string; span?: string } | undefined => {
  const names = places?.find(({ id }) => id === placeId)?.names;

  if (!names?.length) return undefined;

  const { index, valid } = nameIndexOn(names, day);
  const { name } = names[index];

  return valid ? { name } : { name, span: spanText(names[index]) };
};
