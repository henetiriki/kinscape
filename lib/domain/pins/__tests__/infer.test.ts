import { describe, expect, it } from 'vitest';

import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type { PinEventType, SpannedPin } from '@ks/lib/domain/pins/types.ts';
import type { Place } from '@ks/lib/domain/places/types.ts';

import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import { inferPlaces, treePins } from '@ks/lib/domain/pins/infer.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';

// PIN-10, PIN-04. Data is synthetic.
const pinId = (last: string) =>
  parsePinId(`01900000-0000-7000-8000-0000000000${last}`)!;
const placeId = (last: string) =>
  parsePlaceId(`01900000-0000-7000-a000-0000000000${last}`)!;
const personId = (last: string) =>
  parsePersonId(`01900000-0000-7000-9000-0000000000${last}`)!;

type Options = {
  date2?: string;
  eventType?: PinEventType;
  person?: string;
  place?: string;
};

const pinOf = (
  id: string,
  qualifier: Qualifier,
  date1: string,
  { date2, eventType = 'residence', person = 'd1', place }: Options = {}
): SpannedPin => {
  const date = fuzzyDateOf(qualifier, date1, date2);

  return {
    address: '',
    date,
    eventType,
    id: pinId(id),
    notes: '',
    personId: personId(person),
    ...(place === undefined ? {} : { placeId: placeId(place) }),
    sources: '',
    span: spanOf(date, {}),
    version: 1,
  };
};

const placeOf = (last: string, latitude: number, longitude: number): Place => ({
  id: placeId(last),
  latitude,
  longitude,
  precision: 'town',
  version: 1,
});

const GRAAFF_REINET = placeOf('c1', -32.25, 24.53);
const CRADOCK = placeOf('c2', -32.16, 25.62);

const read = (pins: SpannedPin[]) => treePins(pins, [GRAAFF_REINET, CRADOCK]);

describe('inferPlaces', () => {
  // PIN-10
  it('gives a Pin with no Place the Place of the previous Pin, and names that Pin', () => {
    const born = pinOf('a1', 'EXACT', '1840', { place: 'c1' });
    const later = pinOf('a2', 'EXACT', '1850');
    const { placed, unmapped } = inferPlaces([later, born]);

    expect(unmapped).toEqual([]);
    expect(placed).toEqual([
      { ...later, inferredFrom: born.id, placeId: born.placeId },
      born,
    ]);
  });

  // PIN-10
  it('gives a Pin with no Place the Place of the next Pin if no Pin is before it', () => {
    const early = pinOf('a1', 'EXACT', '1830');
    const later = pinOf('a2', 'EXACT', '1840', { place: 'c1' });

    expect(inferPlaces([early, later]).placed[0]).toMatchObject({
      id: early.id,
      inferredFrom: later.id,
      placeId: later.placeId,
    });
  });

  // PIN-10
  it('prefers the previous Pin to the next Pin', () => {
    const previous = pinOf('a1', 'EXACT', '1840', { place: 'c1' });
    const middle = pinOf('a2', 'EXACT', '1850');
    const next = pinOf('a3', 'EXACT', '1860', { place: 'c2' });

    expect(inferPlaces([previous, middle, next]).placed[1]).toMatchObject({
      inferredFrom: previous.id,
      placeId: previous.placeId,
    });
  });

  // D1
  it('puts a Pin with a Place before a Pin with no Place on the same days', () => {
    const earlier = pinOf('a1', 'EXACT', '1840', { place: 'c1' });
    // The id of the Pin with no Place is lower, so only the Place rule can put it second.
    const none = pinOf('a2', 'EXACT', '1850');
    const same = pinOf('a3', 'EXACT', '1850', { place: 'c2' });

    expect(inferPlaces([earlier, none, same]).placed[1]).toMatchObject({
      inferredFrom: same.id,
      placeId: same.placeId,
    });
  });

  // PIN-10
  it('gives two Pins with no Place the Place of the one Pin before both', () => {
    const giver = pinOf('a1', 'EXACT', '1840', { place: 'c1' });
    const second = pinOf('a2', 'EXACT', '1850');
    const third = pinOf('a3', 'EXACT', '1860');
    const { placed } = inferPlaces([giver, second, third]);

    expect(placed.map(({ inferredFrom }) => inferredFrom)).toEqual([
      undefined,
      giver.id,
      giver.id,
    ]);
  });

  // PIN-10
  it('lists a Pin with no Place as unmapped if the Person has no Pin with a Place', () => {
    const only = pinOf('a1', 'EXACT', '1850');

    expect(inferPlaces([only])).toEqual({ placed: [], unmapped: [only] });
  });

  // PIN-10
  it('infers for each Person on its own', () => {
    const ana = pinOf('a1', 'EXACT', '1840', { place: 'c1' });
    const jan = pinOf('a2', 'EXACT', '1850', { person: 'd2' });

    expect(inferPlaces([ana, jan])).toEqual({ placed: [ana], unmapped: [jan] });
  });

  // PIN-10
  it('keeps the order of the list it reads', () => {
    const second = pinOf('a2', 'EXACT', '1850');
    const first = pinOf('a1', 'EXACT', '1840', { place: 'c1' });
    const { placed } = inferPlaces([second, first]);

    expect(placed.map(({ id }) => id)).toEqual([second.id, first.id]);
  });
});

describe('treePins', () => {
  // PIN-10
  it('gives the MapPin of an inferred Place the Place id, the point and the Pin that gave it', () => {
    const born = pinOf('a1', 'EXACT', '1840', { place: 'c1' });
    const moved = pinOf('a2', 'EXACT', '1850');
    const { pins, unmapped } = read([born, moved]);

    expect(unmapped).toEqual([]);
    expect(pins.find(({ id }) => id === moved.id)).toMatchObject({
      inferredFrom: born.id,
      latitude: GRAAFF_REINET.latitude,
      longitude: GRAAFF_REINET.longitude,
      placeId: GRAAFF_REINET.id,
    });
    expect(pins.find(({ id }) => id === born.id)).not.toHaveProperty(
      'inferredFrom'
    );
  });

  // PIN-10
  it('moves the inferred Place with the Pin that gives it', () => {
    const moved = pinOf('a1', 'EXACT', '1840', { place: 'c2' });
    const later = pinOf('a2', 'EXACT', '1850');

    expect(read([moved, later]).pins[1]).toMatchObject({
      placeId: CRADOCK.id,
    });
  });

  // PIN-10
  it('gives each Pin of a Person with no Place as an Unmapped pin with no Place fields', () => {
    const { pins, unmapped } = read([
      pinOf('a1', 'EXACT', '1850-03-04'),
      pinOf('a2', 'FROM', '1850', { date2: '1860' }),
    ]);

    expect(pins).toEqual([]);
    expect(Object.keys(unmapped[0]).sort()).toEqual([
      'date1',
      'eventType',
      'id',
      'personId',
      'qualifier',
      'span',
    ]);
    expect(Object.keys(unmapped[1]).sort()).toContain('date2');
  });

  // PIN-04
  it('gives a Pin dated ABT 1850 the same span with an inferred Place as with its own', () => {
    const giver = pinOf('a1', 'EXACT', '1840', { place: 'c1' });
    const inferred = pinOf('a2', 'ABT', '1850');
    const own = pinOf('a2', 'ABT', '1850', { place: 'c1' });

    expect(read([giver, inferred]).pins[1].span).toEqual(
      read([giver, own]).pins[1].span
    );
  });

  // D6
  it('lets a Pin at a Place outside the map bounds give its Place', () => {
    const london = placeOf('c3', 51.5, -0.12);
    const giver = pinOf('a1', 'EXACT', '1650', { place: 'c3' });
    const later = pinOf('a2', 'EXACT', '1660');
    const { pins } = treePins([giver, later], [london]);

    expect(pins[1]).toMatchObject({
      inferredFrom: giver.id,
      latitude: 51.5,
      longitude: -0.12,
      placeId: london.id,
    });
  });

  // PIN-10
  it('omits a Pin whose Place is not in the list, and each Pin that takes it', () => {
    const lost = pinOf('a1', 'EXACT', '1840', { place: 'c9' });
    const later = pinOf('a2', 'EXACT', '1850');

    expect(read([lost, later])).toEqual({ pins: [], unmapped: [] });
  });
});
