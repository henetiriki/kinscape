import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type {
  FoundPlace,
  NamedPlace,
  PlaceMatch,
} from '#ks/lib/domain/places/types.ts';

import { nameOn } from '#ks/lib/domain/places/name-on.mts';
import { collator } from '#ks/lib/domain/text/collator.mts';
import { plain } from '#ks/lib/domain/text/plain.mts';

/**
 * The Places with a name that holds `text`, with no case and no accents. This does not depend on
 * the Map date, so a caller can keep the result while the Map date changes. An empty text matches
 * no Place: a Tree can hold 10,000.
 */
export const matchPlaces = (
  places: readonly NamedPlace[],
  text: string
): PlaceMatch[] => {
  const wanted = plain(text);

  if (wanted === '') return [];

  return places.flatMap(place => {
    const matches = place.names
      .map(({ name }) => name)
      .filter(name => plain(name).includes(wanted));

    return matches.length === 0 ? [] : [{ matches, place }];
  });
};

/**
 * The rows of the matched Places on `day`. The row name is the name on `day` if it matches, else
 * the first name that matches in the saved order. `also` is the name on `day` when the row shows
 * another name. The rows sort by the row name, then by the Place id (EXP-04, D7, D11).
 */
export const rowsOn = (
  matched: readonly PlaceMatch[],
  day: Day
): FoundPlace[] =>
  matched
    .map(({ matches, place }) => {
      const { name: current } = nameOn(place.names, day);
      const name = matches.includes(current) ? current : matches[0];

      return { also: name === current ? undefined : current, name, place };
    })
    .toSorted(
      (a, b) =>
        collator.compare(a.name, b.name) || a.place.id.localeCompare(b.place.id)
    );
