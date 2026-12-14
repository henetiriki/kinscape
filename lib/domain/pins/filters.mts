import type { PersonSummary } from '#ks/lib/domain/persons/types.ts';
import type {
  Branch,
  MapPin,
  PinEventType,
  PinFilters,
} from '#ks/lib/domain/pins/types.ts';
import type { ParentLink } from '#ks/lib/domain/relationships/types.ts';

import { surnameMatch } from '#ks/lib/domain/persons/list.mts';
import { EVENT_TYPES } from '#ks/lib/domain/pins/schemas.mts';
import { branchOf } from '#ks/lib/domain/relationships/branch.mts';

/** Each Event type, in the order of `EVENT_TYPES`. */
export const ALL_EVENTS: PinEventType[] = [...EVENT_TYPES];

/** The directions of the Branch filter. */
export const BRANCHES = ['ancestors', 'descendants'] as const;

/**
 * The filters with no filter active: each Event type is on, the Person is "Anyone", Branch is
 * "Everyone" and no surname token is set. It is the start value, and the value of "Clear filters".
 */
export const NO_FILTERS: PinFilters = {
  branch: '',
  branchPerson: '',
  events: ALL_EVENTS,
  person: '',
  surnames: [],
};

/**
 * The number of active fields, for the badge of the Filters tab. The Event type field is active
 * when a chip is off, Person when one is picked and Surname when it holds a token. Branch is active
 * when it has a direction and a Person (D2).
 */
export const activeFields = ({
  branch,
  branchPerson,
  events,
  person,
  surnames,
}: PinFilters): number =>
  Number(events.length < ALL_EVENTS.length) +
  Number(person !== '') +
  Number(surnames.length > 0) +
  Number(branch !== '' && branchPerson !== '');

/**
 * A test of a Pin against the filters: its Event type is on, it belongs to the picked Person, to a
 * Person that a token keeps and to the branch. The tokens and the branch run over the Persons and
 * the links once, so each Pin costs one `Set` lookup for each (NFR-01).
 */
export const pinKeeper = (
  { branch, branchPerson, events, person, surnames }: PinFilters,
  {
    links,
    people,
  }: { links: readonly ParentLink[]; people: readonly PersonSummary[] }
): ((pin: Pick<MapPin, 'eventType' | 'personId'>) => boolean) => {
  const named = surnames.length > 0 ? surnameMatch(people, surnames).ids : null;
  const inBranch =
    branch !== '' && branchPerson !== ''
      ? branchOf(links, branchPerson, branch)
      : null;

  return ({ eventType, personId }) =>
    events.includes(eventType) &&
    (person === '' || personId === person) &&
    (named === null || named.has(personId)) &&
    (inBranch === null || inBranch.has(personId));
};

/**
 * The filters with a new Branch direction. A change between the two directions keeps the Person; a
 * change to "Everyone" clears it (D3).
 */
export const withBranch = (
  filters: PinFilters,
  branch: '' | Branch
): PinFilters => ({
  ...filters,
  branch,
  branchPerson: branch === '' ? '' : filters.branchPerson,
});
