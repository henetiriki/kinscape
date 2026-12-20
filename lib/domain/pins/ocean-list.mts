import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { PersonSummary } from '#ks/lib/domain/persons/types.ts';
import type { UnmappedPin } from '#ks/lib/domain/pins/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { byName } from '#ks/lib/domain/persons/list.mts';
import { byOrderDays } from '#ks/lib/domain/pins/order.mts';
import { isCurrentOn } from '#ks/lib/domain/validity/validity.mts';

type Names = ReadonlyMap<
  UnmappedPin['personId'],
  Pick<PersonSummary, 'givenNames' | 'surname'>
>;

const NO_NAME = { givenNames: '', surname: '' };

/**
 * The rows of the ocean list (PIN-10): the kept Unmapped pins that show on `day`. They sort by
 * order days, then by the name of their Person, then by id (EXP-05). A Person with no loaded name
 * sorts as an empty name.
 */
export const oceanRows = <P extends { shown: Validity } & UnmappedPin>(
  pins: P[],
  day: Day,
  names: Names
): P[] =>
  pins
    .filter(({ shown }) => isCurrentOn(shown, day))
    .toSorted(
      (a, b) =>
        byOrderDays(a, b) ||
        byName(
          names.get(a.personId) ?? NO_NAME,
          names.get(b.personId) ?? NO_NAME
        ) ||
        a.id.localeCompare(b.id)
    );
