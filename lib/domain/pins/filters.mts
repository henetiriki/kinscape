import type { PersonSummary } from '#ks/lib/domain/persons/types.ts';
import type {
  EventType,
  MapPin,
  PinFilters,
} from '#ks/lib/domain/pins/types.ts';

import { surnameMatch } from '#ks/lib/domain/persons/list.mts';
import { EVENT_TYPES } from '#ks/lib/domain/pins/schemas.mts';

/** Each Event type, in the order of `EVENT_TYPES`. */
export const ALL_EVENTS: EventType[] = [...EVENT_TYPES];

/**
 * The filters with no filter active: each Event type is on, the Person is "Anyone" and no surname
 * token is set. It is the start value, and the value of "Clear filters".
 */
export const NO_FILTERS: PinFilters = {
  events: ALL_EVENTS,
  person: '',
  surnames: [],
};

/**
 * The number of active fields, for the badge of the Filters tab. The Event type field is active
 * when a chip is off, Person when one is picked and Surname when it holds a token.
 */
export const activeFields = ({
  events,
  person,
  surnames,
}: PinFilters): number =>
  Number(events.length < ALL_EVENTS.length) +
  Number(person !== '') +
  Number(surnames.length > 0);

/**
 * A test of a Pin against the filters: its Event type is on, it belongs to the picked Person and
 * to a Person that a token keeps. The tokens run over the Persons once, so each Pin costs one
 * `Set` lookup (NFR-01).
 */
export const pinKeeper = (
  { events, person, surnames }: PinFilters,
  people: readonly PersonSummary[]
): ((pin: Pick<MapPin, 'eventType' | 'personId'>) => boolean) => {
  const named = surnames.length > 0 ? surnameMatch(people, surnames).ids : null;

  return ({ eventType, personId }) =>
    events.includes(eventType) &&
    (person === '' || personId === person) &&
    (named === null || named.has(personId));
};
