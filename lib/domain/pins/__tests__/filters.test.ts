import { describe, expect, it } from 'vitest';

import type { PinFilters } from '@ks/lib/domain/pins/types.ts';

import {
  activeFields,
  ALL_EVENTS,
  keeps,
  NO_FILTERS,
} from '@ks/lib/domain/pins/filters.mts';
import { EVENT_TYPES } from '@ks/lib/domain/pins/schemas.mts';

const withoutBirth: PinFilters = {
  events: ALL_EVENTS.filter(event => event !== 'birth'),
};

describe('ALL_EVENTS', () => {
  // EXP-03
  it('holds each Event type', () => {
    expect(ALL_EVENTS).toEqual([...EVENT_TYPES]);
  });
});

describe('NO_FILTERS', () => {
  // EXP-03
  it('has each Event type on and no active field', () => {
    expect(NO_FILTERS).toEqual({ events: [...EVENT_TYPES] });
    expect(activeFields(NO_FILTERS)).toBe(0);
  });
});

describe('activeFields', () => {
  // EXP-03
  it('is 0 when each chip is on', () => {
    expect(activeFields({ events: ALL_EVENTS })).toBe(0);
  });

  // EXP-03
  it('is 1 when a chip is off', () => {
    expect(activeFields(withoutBirth)).toBe(1);
  });

  // EXP-03
  it('is still 1 when each chip is off', () => {
    expect(activeFields({ events: [] })).toBe(1);
  });
});

describe('keeps', () => {
  // EXP-03
  it('keeps a Pin whose Event type is on', () => {
    expect(keeps(withoutBirth, { eventType: 'death' })).toBe(true);
  });

  // EXP-03
  it('drops a Pin whose Event type is off', () => {
    expect(keeps(withoutBirth, { eventType: 'birth' })).toBe(false);
  });
});
