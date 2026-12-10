import type { EventType, PinFilters } from '#ks/lib/domain/pins/types.ts';

import { EVENT_TYPES } from '#ks/lib/domain/pins/schemas.mts';

/** Each Event type: the start value of the filters, and the value of "Clear filters". */
export const ALL_EVENTS: EventType[] = [...EVENT_TYPES];

/** The number of active fields, for the badge of the Filters tab. The Event type field is active when a chip is off. */
export const activeFields = ({ events }: PinFilters): number =>
  events.length < ALL_EVENTS.length ? 1 : 0;

/** Whether the filters keep the Pin: its Event type is on. */
export const keeps = (
  { events }: PinFilters,
  { eventType }: { eventType: EventType }
): boolean => events.includes(eventType);
