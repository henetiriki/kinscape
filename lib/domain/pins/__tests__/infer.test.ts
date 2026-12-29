import { describe, expect, it } from 'vitest';

import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type { SpannedPin } from '@ks/lib/domain/pins/types.ts';
import type { Place } from '@ks/lib/domain/places/types.ts';

import {
  placeIdOf,
  spannedPinOf,
} from '@ks/lib/domain/pins/__tests__/map-pin.ts';
import { inferPlaces, treePins } from '@ks/lib/domain/pins/infer.mts';

// PIN-10, PIN-04. Data is synthetic.
type Options = { date2?: string; person?: string; place?: string };

/** A residence of the Person `person` with the Place `place`, if it has one. The ids are the last two characters. */
const pinOf = (
  id: string,
  qualifier: Qualifier,
  date1: string,
  { date2, person, place }: Options = {}
): SpannedPin =>
  spannedPinOf('residence', qualifier, date1, {
    date2,
    id,
    person,
    placeId: place === undefined ? undefined : placeIdOf(place),
  });

const placeOf = (last: string, latitude: number, longitude: number): Place => ({
  id: placeIdOf(last),
  latitude,
  longitude,
  precision: 'town',
  version: 1,
});

const GRAAFF_REINET = placeOf('c1', -32.25, 24.53);
const CRADOCK = placeOf('c2', -32.16, 25.62);

/** A residence of 1840 with a Place, and one of 1850 with none, which takes that Place. */
const GIVER = pinOf('a1', 'EXACT', '1840', { place: 'c1' });
const TAKER = pinOf('a2', 'EXACT', '1850');

const read = (pins: SpannedPin[]) => treePins(pins, [GRAAFF_REINET, CRADOCK]);

describe('inferPlaces', () => {
  // PIN-10
  it('gives a Pin with no Place the Place of the previous Pin, and names that Pin', () => {
    const { placed, unmapped } = inferPlaces([TAKER, GIVER]);

    expect(unmapped).toEqual([]);
    expect(placed).toEqual([
      { ...TAKER, inferredFrom: GIVER.id, placeId: GIVER.placeId },
      GIVER,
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
    const next = pinOf('a3', 'EXACT', '1860', { place: 'c2' });

    expect(inferPlaces([GIVER, TAKER, next]).placed[1]).toMatchObject({
      inferredFrom: GIVER.id,
      placeId: GIVER.placeId,
    });
  });

  // D1
  it('puts a Pin with a Place before a Pin with no Place on the same days', () => {
    // The id of the Pin with no Place is lower, so only the Place rule can put it second.
    const none = pinOf('a2', 'EXACT', '1850');
    const same = pinOf('a3', 'EXACT', '1850', { place: 'c2' });

    expect(inferPlaces([GIVER, none, same]).placed[1]).toMatchObject({
      inferredFrom: same.id,
      placeId: same.placeId,
    });
  });

  // PIN-10
  it('gives two Pins with no Place the Place of the one Pin before both', () => {
    const third = pinOf('a3', 'EXACT', '1860');
    const { placed } = inferPlaces([GIVER, TAKER, third]);

    expect(placed.map(({ inferredFrom }) => inferredFrom)).toEqual([
      undefined,
      GIVER.id,
      GIVER.id,
    ]);
  });

  // PIN-10
  it('lists a Pin with no Place as unmapped if the Person has no Pin with a Place', () => {
    const only = pinOf('a1', 'EXACT', '1850');

    expect(inferPlaces([only])).toEqual({ placed: [], unmapped: [only] });
  });

  // PIN-10
  it('infers for each Person on its own', () => {
    const jan = pinOf('a2', 'EXACT', '1850', { person: 'd2' });

    expect(inferPlaces([GIVER, jan])).toEqual({
      placed: [GIVER],
      unmapped: [jan],
    });
  });

  // PIN-10
  it('keeps the order of the list it reads', () => {
    const { placed } = inferPlaces([TAKER, GIVER]);

    expect(placed.map(({ id }) => id)).toEqual([TAKER.id, GIVER.id]);
  });
});

describe('treePins', () => {
  // PIN-10
  it('gives the MapPin of an inferred Place the Place id, the point and the Pin that gave it', () => {
    const { pins, unmapped } = read([GIVER, TAKER]);

    expect(unmapped).toEqual([]);
    expect(pins.find(({ id }) => id === TAKER.id)).toMatchObject({
      inferredFrom: GIVER.id,
      latitude: GRAAFF_REINET.latitude,
      longitude: GRAAFF_REINET.longitude,
      placeId: GRAAFF_REINET.id,
    });
    expect(pins.find(({ id }) => id === GIVER.id)).not.toHaveProperty(
      'inferredFrom'
    );
  });

  // PIN-10
  it('moves the inferred Place with the Pin that gives it', () => {
    const moved = pinOf('a1', 'EXACT', '1840', { place: 'c2' });

    expect(read([moved, TAKER]).pins[1]).toMatchObject({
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
