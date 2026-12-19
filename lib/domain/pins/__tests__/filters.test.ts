import { describe, expect, it } from 'vitest';

import type { MapPin, PinFilters } from '@ks/lib/domain/pins/types.ts';

import { person } from '@ks/lib/domain/persons/__tests__/person';
import { pinOf, unmappedOf } from '@ks/lib/domain/pins/__tests__/map-pin.ts';
import {
  activeFields,
  ALL_EVENTS,
  NO_FILTERS,
  pinKeeper,
  withBranch,
} from '@ks/lib/domain/pins/filters.mts';
import { EVENT_TYPES } from '@ks/lib/domain/pins/schemas.mts';

const withoutBirth: PinFilters = {
  ...NO_FILTERS,
  events: ALL_EVENTS.filter(event => event !== 'birth'),
};

const people = [
  person({ id: 'p1', surname: 'Rossouw' }),
  person({ id: 'p2', maidenName: 'Rossouw', surname: 'Botha' }),
  person({ id: 'p3', surname: 'Smit' }),
  person({ id: 'p4', surname: 'Botha' }),
];

const idOf = (id: string) => id as MapPin['personId'];

// p1 is the parent of p2, and p2 is the parent of p4. p3 has no link.
const links = [
  { childId: idOf('p2'), parentId: idOf('p1') },
  { childId: idOf('p4'), parentId: idOf('p2') },
];

const context = { links, people };

const placedOf = (eventType: 'baptism' | 'birth', id: string) =>
  pinOf(eventType, 'EXACT', '1850', { id });

const pin = (personId: string, eventType: 'birth' | 'death' = 'death') => ({
  eventType,
  personId: idOf(personId),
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
      branch: '',
      branchPerson: '',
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
    expect(activeFields({ ...NO_FILTERS, person: idOf('p1') })).toBe(1);
    expect(activeFields({ ...NO_FILTERS, surnames: ['a', 'b'] })).toBe(1);
    expect(
      activeFields({ ...withoutBirth, person: idOf('p1'), surnames: ['a'] })
    ).toBe(3);
  });

  // EXP-03
  it('counts Branch only when a direction and a Person are set (D2)', () => {
    const branch = { ...NO_FILTERS, branch: 'descendants' } as const;

    expect(activeFields(branch)).toBe(0);
    expect(activeFields({ ...branch, branchPerson: idOf('p1') })).toBe(1);
    expect(activeFields({ ...NO_FILTERS, branchPerson: idOf('p1') })).toBe(0);
  });
});

describe('withBranch', () => {
  // EXP-03
  it('keeps the Person on a change of direction (D3)', () => {
    const start = {
      ...NO_FILTERS,
      branch: 'descendants',
      branchPerson: idOf('p1'),
    } as const;

    expect(withBranch(start, 'ancestors')).toEqual({
      ...start,
      branch: 'ancestors',
    });
  });

  // EXP-03
  it('clears the Person on "Everyone" (D3)', () => {
    const start = {
      ...NO_FILTERS,
      branch: 'descendants',
      branchPerson: idOf('p1'),
    } as const;

    expect(withBranch(start, '')).toEqual(NO_FILTERS);
  });

  // EXP-03
  it('keeps the other fields', () => {
    expect(withBranch(withoutBirth, 'ancestors')).toEqual({
      ...withoutBirth,
      branch: 'ancestors',
    });
  });
});

describe('pinKeeper', () => {
  // EXP-03
  it('keeps a Pin whose Event type is on', () => {
    expect(pinKeeper(withoutBirth, context)(pin('p1'))).toBe(true);
  });

  // EXP-03
  it('drops a Pin whose Event type is off', () => {
    expect(pinKeeper(withoutBirth, context)(pin('p1', 'birth'))).toBe(false);
  });

  // EXP-03
  it('keeps only the Pins of the picked Person', () => {
    const keeps = pinKeeper({ ...NO_FILTERS, person: idOf('p1') }, context);

    expect(keeps(pin('p1'))).toBe(true);
    expect(keeps(pin('p3'))).toBe(false);
  });

  // EXP-03, PPL-01
  it('keeps the Pins of each Person that a token matches', () => {
    const keeps = pinKeeper({ ...NO_FILTERS, surnames: ['Rossouw'] }, context);

    expect(keeps(pin('p1'))).toBe(true);
    expect(keeps(pin('p2'))).toBe(true);
    expect(keeps(pin('p3'))).toBe(false);
  });

  // EXP-03
  it('keeps the Pins of either family for two tokens', () => {
    const keeps = pinKeeper(
      { ...NO_FILTERS, surnames: ['Rossouw', 'Botha'] },
      context
    );

    expect([keeps(pin('p1')), keeps(pin('p4')), keeps(pin('p3'))]).toEqual([
      true,
      true,
      false,
    ]);
  });

  // EXP-03
  it('does not match part of a surname', () => {
    const keeps = pinKeeper({ ...NO_FILTERS, surnames: ['Ross'] }, context);

    expect(keeps(pin('p1'))).toBe(false);
  });

  // EXP-03
  it('needs a Pin to match the Person, the token and the Event type', () => {
    const filters = {
      ...withoutBirth,
      person: idOf('p2'),
      surnames: ['Rossouw'],
    };
    const keeps = pinKeeper(filters, context);

    expect(keeps(pin('p2'))).toBe(true);
    expect(keeps(pin('p1'))).toBe(false);
    expect(keeps(pin('p2', 'birth'))).toBe(false);
    expect(
      pinKeeper({ ...filters, person: idOf('p4') }, context)(pin('p4'))
    ).toBe(false);
  });

  // EXP-03
  it('keeps the Pins of X and of each descendant', () => {
    const keeps = pinKeeper(
      { ...NO_FILTERS, branch: 'descendants', branchPerson: idOf('p1') },
      context
    );

    expect(['p1', 'p2', 'p4'].map(id => keeps(pin(id)))).toEqual([
      true,
      true,
      true,
    ]);
    expect(keeps(pin('p3'))).toBe(false);
  });

  // EXP-03
  it('keeps the Pins of X and of each ancestor', () => {
    const keeps = pinKeeper(
      { ...NO_FILTERS, branch: 'ancestors', branchPerson: idOf('p4') },
      context
    );

    expect(['p4', 'p2', 'p1'].map(id => keeps(pin(id)))).toEqual([
      true,
      true,
      true,
    ]);
    expect(keeps(pin('p3'))).toBe(false);
  });

  // EXP-03
  it('needs a branch and a surname token together (AND)', () => {
    const keeps = pinKeeper(
      {
        ...NO_FILTERS,
        branch: 'descendants',
        branchPerson: idOf('p1'),
        surnames: ['Botha'],
      },
      context
    );

    expect(keeps(pin('p1'))).toBe(false);
    expect(keeps(pin('p2'))).toBe(true);
    expect(keeps(pin('p4'))).toBe(true);
  });

  // EXP-03
  it('keeps every Pin when no Person is chosen for Branch (D2)', () => {
    const keeps = pinKeeper({ ...NO_FILTERS, branch: 'descendants' }, context);

    expect(keeps(pin('p3'))).toBe(true);
  });

  // EXP-03
  it('keeps every Pin when a Person is chosen for Branch and the direction is "Everyone" (D2)', () => {
    const keeps = pinKeeper(
      { ...NO_FILTERS, branchPerson: idOf('p4') },
      context
    );

    expect(keeps(pin('p3'))).toBe(true);
  });

  // EXP-03, D5
  it('keeps and drops a Pin with an inferred Place and an Unmapped pin as it does each other Pin', () => {
    const giver = placedOf('birth', 'a1');
    const inferred = { ...placedOf('baptism', 'a2'), inferredFrom: giver.id };
    const unmapped = unmappedOf(placedOf('baptism', 'a3'));
    const keeps = pinKeeper(withoutBirth, context);

    expect(keeps(giver)).toBe(false);
    expect(keeps(inferred)).toBe(true);
    expect(keeps(unmapped)).toBe(true);
  });

  // EXP-03, PPL-01
  it('hides the Pins of a Person that a surname token does not match, with an inferred Place or none', () => {
    const inferred = {
      ...placedOf('baptism', 'a2'),
      inferredFrom: placedOf('birth', 'a1').id,
    };
    const unmapped = unmappedOf(placedOf('baptism', 'a3'));
    const names = [person({ id: inferred.personId, surname: 'Rossouw' })];
    const hides = pinKeeper(
      { ...NO_FILTERS, surnames: ['Smit'] },
      { links, people: names }
    );
    const keeps = pinKeeper(
      { ...NO_FILTERS, surnames: ['Rossouw'] },
      { links, people: names }
    );

    expect(hides(inferred)).toBe(false);
    expect(hides(unmapped)).toBe(false);
    expect(keeps(inferred)).toBe(true);
    expect(keeps(unmapped)).toBe(true);
  });

  // EXP-03
  it('hides each Pin for a token while no Person is known', () => {
    expect(
      pinKeeper(
        { ...NO_FILTERS, surnames: ['Rossouw'] },
        { links: [], people: [] }
      )(pin('p1'))
    ).toBe(false);
  });
});
