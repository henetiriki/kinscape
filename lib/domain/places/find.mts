import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { FoundPlace, NamedPlace } from '#ks/lib/domain/places/types.ts';

import { nameOn } from '#ks/lib/domain/places/name-on.mts';
import { plain } from '#ks/lib/domain/text/plain.mts';

const collator = new Intl.Collator('en', { sensitivity: 'base' });

/**
 * The row of a Place for `wanted`, or `undefined` if no name matches. The row name is the name on
 * `day` if it matches, else the first name that matches in the saved order. `also` is the name on
 * `day` when the row shows another name (D7, D11).
 */
const rowOf = (
  place: NamedPlace,
  wanted: string,
  day: Day
): FoundPlace | undefined => {
  const matches = place.names.filter(({ name }) =>
    plain(name).includes(wanted)
  );

  if (matches.length === 0) return undefined;

  const { name: current } = nameOn(place.names, day);
  const name = matches.some(entry => entry.name === current)
    ? current
    : matches[0].name;

  return { also: name === current ? undefined : current, name, place };
};

/**
 * The Places that match `text` on part of any of their names, with no case and no accents. They sort
 * by the row name, then by the Place id (EXP-04, D7). The input keeps its order.
 */
export const findPlaces = (
  places: readonly NamedPlace[],
  text: string,
  day: Day
): FoundPlace[] => {
  const wanted = plain(text);

  // An empty text lists no Place: a Tree can hold 10,000, and each match runs `nameOn`.
  if (wanted === '') return [];

  return places
    .flatMap(place => {
      const row = rowOf(place, wanted, day);

      return row === undefined ? [] : [row];
    })
    .toSorted(
      (a, b) =>
        collator.compare(a.name, b.name) || a.place.id.localeCompare(b.place.id)
    );
};
