import type { ResultGroup } from '@ks/app/components/overlays/types';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';

import { datesOf } from '@ks/features/people/components/dates';
import { findPeople } from '@ks/lib/domain/persons/list.mts';

/** The rows that the "People" group shows. */
const MAX_ROWS = 5;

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
