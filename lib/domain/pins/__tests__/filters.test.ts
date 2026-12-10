import { describe, expect, it } from 'vitest';

import type { MapPin, PinFilters } from '@ks/lib/domain/pins/types.ts';

import {
  activeFields,
  ALL_EVENTS,
  NO_FILTERS,
  pinKeeper,
} from '@ks/lib/domain/pins/filters.mts';
import { EVENT_TYPES } from '@ks/lib/domain/pins/schemas.mts';

const withoutBirth: PinFilters = {
  ...NO_FILTERS,
  events: ALL_EVENTS.filter(event => event !== 'birth'),
};

const person = (id: string, surname: string, maidenName = '') => ({
  born: '',
  bornReading: '',
  deceased: false,
  died: '',
  diedReading: '',
  givenNames: 'Jan',
  id,
  maidenName,
  surname,
  variants: [],
});

const people = [
  person('p1', 'Rossouw'),
  person('p2', 'Botha', 'Rossouw'),
  person('p3', 'Smit'),
  person('p4', 'Botha'),
];

const pin = (personId: string, eventType: 'birth' | 'death' = 'death') => ({
  eventType,
  personId: personId as MapPin['personId'],
});

describe('ALL_EVENTS', () => {
  // EXP-03
  it('holds each Event type', () => {
    expect(ALL_EVENTS).toEqual([...EVENT_TYPES]);
  });
});

describe('NO_FILTERS', () => {
  // EXP-03
  it('has each Event type on, Anyone and no token', () => {
    expect(NO_FILTERS).toEqual({
      events: [...EVENT_TYPES],
      person: '',
      surnames: [],
    });
    expect(activeFields(NO_FILTERS)).toBe(0);
  });
});

describe('activeFields', () => {
  // EXP-03
  it('is 0 when each chip is on', () => {
    expect(activeFields({ ...NO_FILTERS, events: ALL_EVENTS })).toBe(0);
  });

  // EXP-03
  it('is 1 when a chip is off', () => {
    expect(activeFields(withoutBirth)).toBe(1);
  });

  // EXP-03
  it('is still 1 when each chip is off', () => {
    expect(activeFields({ ...NO_FILTERS, events: [] })).toBe(1);
  });

  // EXP-03
  it('counts a Person and one or more tokens once each', () => {
    expect(activeFields({ ...NO_FILTERS, person: 'p1' })).toBe(1);
    expect(activeFields({ ...NO_FILTERS, surnames: ['a', 'b'] })).toBe(1);
    expect(
      activeFields({ ...withoutBirth, person: 'p1', surnames: ['a'] })
    ).toBe(3);
  });
});

describe('pinKeeper', () => {
  // EXP-03
  it('keeps a Pin whose Event type is on', () => {
    expect(pinKeeper(withoutBirth, people)(pin('p1'))).toBe(true);
  });

  // EXP-03
  it('drops a Pin whose Event type is off', () => {
    expect(pinKeeper(withoutBirth, people)(pin('p1', 'birth'))).toBe(false);
  });

  // EXP-03
  it('keeps only the Pins of the picked Person', () => {
    const keeps = pinKeeper({ ...NO_FILTERS, person: 'p1' }, people);

    expect(keeps(pin('p1'))).toBe(true);
    expect(keeps(pin('p3'))).toBe(false);
  });

  // EXP-03, PPL-01
  it('keeps the Pins of each Person that a token matches', () => {
    const keeps = pinKeeper({ ...NO_FILTERS, surnames: ['Rossouw'] }, people);

    expect(keeps(pin('p1'))).toBe(true);
    expect(keeps(pin('p2'))).toBe(true);
    expect(keeps(pin('p3'))).toBe(false);
  });

  // EXP-03
  it('keeps the Pins of either family for two tokens', () => {
    const keeps = pinKeeper(
      { ...NO_FILTERS, surnames: ['Rossouw', 'Botha'] },
      people
    );

    expect([keeps(pin('p1')), keeps(pin('p4')), keeps(pin('p3'))]).toEqual([
      true,
      true,
      false,
    ]);
  });

  // EXP-03
  it('does not match part of a surname', () => {
    const keeps = pinKeeper({ ...NO_FILTERS, surnames: ['Ross'] }, people);

    expect(keeps(pin('p1'))).toBe(false);
  });

  // EXP-03
  it('needs a Pin to match the Person, the token and the Event type', () => {
    const filters = {
      ...withoutBirth,
      person: 'p2',
      surnames: ['Rossouw'],
    };
    const keeps = pinKeeper(filters, people);

    expect(keeps(pin('p2'))).toBe(true);
    expect(keeps(pin('p1'))).toBe(false);
    expect(keeps(pin('p2', 'birth'))).toBe(false);
    expect(pinKeeper({ ...filters, person: 'p4' }, people)(pin('p4'))).toBe(
      false
    );
  });

  // EXP-03
  it('hides each Pin for a token while no Person is known', () => {
    expect(
      pinKeeper({ ...NO_FILTERS, surnames: ['Rossouw'] }, [])(pin('p1'))
    ).toBe(false);
  });
});
