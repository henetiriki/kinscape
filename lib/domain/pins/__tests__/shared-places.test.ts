import { describe, expect, it } from 'vitest';

import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { MapPin, ShownPin } from '@ks/lib/domain/pins/types.ts';

import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import { MAX_ZOOM } from '@ks/lib/domain/map/view.mts';
import {
  groupByPlace,
  pinGroups,
  placeKey,
} from '@ks/lib/domain/pins/shared-places.mts';

// PIN-06, EXP-08.
const day = (value: number) => value as Day;

const pin = (
  last: string,
  from: number,
  to: null | number,
  [longitude, latitude] = [26.1, -29.1],
  shown = { validFrom: day(from), validTo: to === null ? null : day(to) }
): ShownPin => ({
  date1: '1890',
  eventType: 'residence',
  id: parsePinId(`01900000-0000-7000-8000-0000000000${last}`)!,
  latitude,
  longitude,
  personId: parsePersonId('01900000-0000-7000-9000-0000000000d1')!,
  placeId: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  qualifier: 'EXACT',
  shown,
  span: { validFrom: day(from), validTo: to === null ? null : day(to) },
});

const ids = (pins: MapPin[]) => pins.map(({ id }) => id.slice(-2));

/** The longitude `px` px east of 26.1 at zoom 5, on the same latitude (a small shift, so the scale holds). */
const eastOf = (px: number): [number, number] => [
  26.1 + (360 * px) / (512 * 2 ** 5),
  -29.1,
];

describe('groupByPlace', () => {
  it('puts Pins with equal positions in one group, and others apart', () => {
    const groups = groupByPlace([
      pin('a1', 0, 10),
      pin('a2', 0, 10, [18.4, -33.9]),
      pin('a3', 0, 10),
    ]);

    expect(groups.map(ids)).toEqual([['a1', 'a3'], ['a2']]);
  });

  it('names a Place by its position', () => {
    expect(placeKey(pin('a1', 0, 10))).toBe('26.1,-29.1');
  });
});

describe('pinGroups', () => {
  const same = groupByPlace([
    pin('b3', 4, 20),
    pin('b1', 0, 20),
    pin('b2', 0, 20),
    pin('c1', 0, 20, [18.4, -33.9]),
  ]);

  it('keeps a Place with one Pin as a single Place', () => {
    const { groups, single } = pinGroups(same, day(2), 5);

    expect(single).toEqual(['18.4,-33.9']);
    expect(groups).toHaveLength(1);
  });

  it('gives a Place of two or more Pins a group that fans out, at the Place', () => {
    const [group] = pinGroups(same, day(5), 5).groups;

    expect(group).toEqual({
      key: '26.1,-29.1',
      middle: [26.1, -29.1],
      pins: [same[0][1], same[0][2], same[0][0]],
      places: ['26.1,-29.1'],
    });
  });

  it('sorts the Pins by span start, then by id (#863 plan D5)', () => {
    expect(ids(pinGroups(same, day(5), 5).groups[0].pins)).toEqual([
      'b1',
      'b2',
      'b3',
    ]);
  });

  it('keeps the order by span start when the shown days differ (D4)', () => {
    const early = pin('d1', 0, 20, undefined, {
      validFrom: day(0),
      validTo: day(20),
    });
    const late = pin('d2', 2, 20, undefined, {
      validFrom: day(-9),
      validTo: day(20),
    });

    expect(ids(pinGroups([[late, early]], day(5), 5).groups[0].pins)).toEqual([
      'd1',
      'd2',
    ]);
  });

  it('puts the lower id first for two Pins with the same span start', () => {
    const second = pin('f2', 0, 20);
    const first = pin('f1', 0, 20);

    expect(ids(pinGroups([[second, first]], day(6), 5).groups[0].pins)).toEqual(
      ['f1', 'f2']
    );
  });

  it('counts only the Pins that the day shows (#863 D2)', () => {
    expect(ids(pinGroups(same, day(2), 5).groups[0].pins)).toEqual([
      'b1',
      'b2',
    ]);
    expect(pinGroups(same, day(25), 5)).toEqual({ groups: [], single: [] });
  });

  it('joins Places that are closer than 40px and gives the zoom of the split', () => {
    const near = [pin('a3', 0, 20), pin('a4', 0, 20, eastOf(30))];
    const { groups, single } = pinGroups(groupByPlace(near), day(5), 5);

    expect(single).toEqual([]);
    expect(groups).toHaveLength(1);
    expect(groups[0].places).toEqual(near.map(placeKey));
    expect(groups[0].key).toBe(placeKey(near[0]));
    expect(ids(groups[0].pins)).toEqual(['a3', 'a4']);
    expect(groups[0].zoomTo!()).toBeGreaterThan(5.4);
    expect(groups[0].zoomTo!()).toBeLessThan(5.5);
  });

  it('keeps Places that are 40px apart as single Places', () => {
    const apart = [pin('b4', 0, 20), pin('b5', 0, 20, eastOf(40))];

    expect(pinGroups(groupByPlace(apart), day(5), 5)).toEqual({
      groups: [],
      single: apart.map(placeKey),
    });
  });

  it('gives the closest zoom to Places that never split', () => {
    const touching = [pin('c3', 0, 20), pin('c4', 0, 20, [26.1 + 1e-7, -29.1])];

    expect(
      pinGroups(groupByPlace(touching), day(5), 5).groups[0].zoomTo!()
    ).toBe(MAX_ZOOM);
  });

  it('gives no zoom at the closest zoom, so the Pins fan out', () => {
    const touching = [pin('c5', 0, 20), pin('c6', 0, 20, [26.1 + 1e-7, -29.1])];
    const [group] = pinGroups(groupByPlace(touching), day(5), MAX_ZOOM).groups;

    expect(group.places).toHaveLength(2);
    expect(group.zoomTo).toBeUndefined();
  });
});
