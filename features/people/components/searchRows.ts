import type { PolityAt, ResultGroup } from '@ks/app/components/overlays/types';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type { FoundPlace, Place } from '@ks/lib/domain/places/types.ts';

import { datesOf } from '@ks/features/people/components/dates';
import { PRECISION_OPTIONS } from '@ks/features/people/components/pin-messages';
import { findPeople } from '@ks/lib/domain/persons/list.mts';

/** The rows that the "People" group and the "Places" group show. */
const MAX_ROWS = 5;

/**
 * The second line of a Place row, and the helper of the Pin form's Place name field: the precision,
 * then " · " and the Polity name if `polity` gives one (D5, D7, D12).
 */
export const placeLine = (
  place: Pick<Place, 'latitude' | 'longitude' | 'precision'>,
  polity: PolityAt
): string => {
  const label = PRECISION_OPTIONS.find(
    ({ value }) => value === place.precision
  )!.label;
  const inside = polity(place);

  return inside ? `${label} · ${inside}` : label;
};

/**
 * The "Places" group of the map search: the first 5 of `found`, and a line that counts the rest. A
 * row's second line is `placeLine`.
 */
export const placesGroup = (
  found: readonly FoundPlace[],
  polity: PolityAt
): ResultGroup => {
  const rest = found.length - MAX_ROWS;

  return {
    heading: 'Places',
    id: 'places',
    more: rest > 0 ? `${rest} more: type more letters` : undefined,
    rows: found.slice(0, MAX_ROWS).map(({ also, name, place }) => ({
      id: place.id,
      kind: 'place' as const,
      props: { also, line: placeLine(place, polity), name },
    })),
  };
};

/**
 * The "People" group of the map search: the first 5 Persons that match `text`, in the order of
 * `findPeople`, and a line that counts the rest (EXP-04).
 */
export const peopleGroup = (
  people: readonly PersonSummary[],
  text: string
): ResultGroup => {
  const found = findPeople(people, text);
  const rest = found.length - MAX_ROWS;

  return {
    heading: 'People',
    id: 'people',
    more: rest > 0 ? `${rest} more: type more letters` : undefined,
    rows: found.slice(0, MAX_ROWS).map(({ match, person }) => ({
      id: person.id,
      kind: 'person' as const,
      props: {
        ...datesOf(person),
        givenNames: person.givenNames,
        maidenName: person.maidenName || undefined,
        matchedVariant: match.variant,
        surname: person.surname,
      },
    })),
  };
};
