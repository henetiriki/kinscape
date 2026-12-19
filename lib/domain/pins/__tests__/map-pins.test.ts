import { describe, expect, it } from 'vitest';

import type { MapPin, SpannedPin } from '@ks/lib/domain/pins/types.ts';
import type { Place } from '@ks/lib/domain/places/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import {
  mapPins,
  unmappedPin,
  withMapPin,
} from '@ks/lib/domain/pins/map-pins.mts';

// PIN-02, NFR-03.
const id = (last: string) => `01900000-0000-7000-8000-0000000000${last}`;

const place = (last: string, latitude: number, longitude: number): Place => ({
  id: parsePlaceId(id(last))!,
  latitude,
  longitude,
  precision: 'town',
  version: 3,
});

const pin = (last: string, placeLast: string): SpannedPin => ({
  address: '1 Church Street',
  date: fuzzyDateOf('EXACT', '1850-03-04'),
  eventType: 'baptism',
  id: parsePinId(id(last))!,
  notes: 'A private note',
  personId: parsePersonId(id('f1'))!,
  placeId: parsePlaceId(id(placeLast))!,
  sources: 'A parish register',
  span: { validFrom: toDay('1850-03-04'), validTo: toDay('1850-03-05') },
  version: 2,
});

describe('mapPins', () => {
  it('holds only the id, the position, the span, the event type and the date of a single-date Pin', () => {
    const [mapped] = mapPins([pin('a1', 'b1')], [place('b1', -33.9, 18.4)]);

    expect(Object.keys(mapped).sort()).toEqual([
      'date1',
      'eventType',
      'id',
      'latitude',
      'longitude',
      'personId',
      'placeId',
      'qualifier',
      'span',
    ]);
    expect(mapped).toEqual({
      date1: '1850-03-04',
      eventType: 'baptism',
      id: id('a1'),
      latitude: -33.9,
      longitude: 18.4,
      personId: id('f1'),
      placeId: id('b1'),
      qualifier: 'EXACT',
      span: { validFrom: toDay('1850-03-04'), validTo: toDay('1850-03-05') },
    });
  });

  it('adds date2 for a Pin with two dates', () => {
    const range: SpannedPin = {
      ...pin('a1', 'b1'),
      date: fuzzyDateOf('BET', '1890', '1905'),
    };
    const [mapped] = mapPins([range], [place('b1', -33.9, 18.4)]);

    expect(Object.keys(mapped).sort()).toEqual([
      'date1',
      'date2',
      'eventType',
      'id',
      'latitude',
      'longitude',
      'personId',
      'placeId',
      'qualifier',
      'span',
    ]);
    expect(mapped).toMatchObject({
      date1: '1890',
      date2: '1905',
      qualifier: 'BET',
    });
  });

  it('gives each Pin the position of its own Place', () => {
    const places = [place('b1', -33.9, 18.4), place('b2', -26.2, 28.0)];

    expect(
      mapPins([pin('a1', 'b2'), pin('a2', 'b1')], places).map(mapped => [
        mapped.id,
        mapped.latitude,
        mapped.longitude,
      ])
    ).toEqual([
      [id('a1'), -26.2, 28.0],
      [id('a2'), -33.9, 18.4],
    ]);
  });

  it('gives two Pins on one Place the same position', () => {
    const mapped = mapPins(
      [pin('a1', 'b1'), pin('a2', 'b1')],
      [place('b1', -33.9, 18.4)]
    );

    expect(mapped).toHaveLength(2);
    expect(mapped[0]!.placeId).toBe(mapped[1]!.placeId);
    expect(mapped[0]).toMatchObject({ latitude: -33.9, longitude: 18.4 });
    expect(mapped[1]).toMatchObject({ latitude: -33.9, longitude: 18.4 });
  });

  it('drops a Pin whose Place is not in the list', () => {
    expect(
      mapPins(
        [pin('a1', 'b1'), pin('a2', 'b9')],
        [place('b1', -33.9, 18.4)]
      ).map(mapped => mapped.id)
    ).toEqual([id('a1')]);
  });

  // PIN-10
  it('drops a Pin with no Place', () => {
    const unplaced = { ...pin('a2', 'b1'), placeId: undefined };

    expect(
      mapPins([pin('a1', 'b1'), unplaced], [place('b1', -33.9, 18.4)]).map(
        mapped => mapped.id
      )
    ).toEqual([id('a1')]);
  });

  it('gives no Pin for an empty Tree', () => {
    expect(mapPins([], [])).toEqual([]);
    expect(mapPins([], [place('b1', -33.9, 18.4)])).toEqual([]);
  });

  // PIN-10
  it('copies the id of the Pin that gave an inferred Place', () => {
    const inferred = {
      ...pin('a2', 'b1'),
      inferredFrom: parsePinId(id('a1'))!,
    };
    const [own, taken] = mapPins(
      [pin('a1', 'b1'), inferred],
      [place('b1', -33.9, 18.4)]
    );

    expect(taken).toMatchObject({ id: id('a2'), inferredFrom: id('a1') });
    expect(own).not.toHaveProperty('inferredFrom');
  });
});

describe('unmappedPin', () => {
  // PIN-10
  it('holds the id, the span, the event type, the Person id and the date, and no Place', () => {
    expect(unmappedPin(pin('a1', 'b1'))).toEqual({
      date1: '1850-03-04',
      eventType: 'baptism',
      id: id('a1'),
      personId: id('f1'),
      qualifier: 'EXACT',
      span: { validFrom: toDay('1850-03-04'), validTo: toDay('1850-03-05') },
    });
  });

  // PIN-10
  it('adds date2 for a Pin with two dates', () => {
    const range: SpannedPin = {
      ...pin('a1', 'b1'),
      date: fuzzyDateOf('BET', '1890', '1905'),
    };

    expect(unmappedPin(range)).toMatchObject({ date1: '1890', date2: '1905' });
  });
});

describe('withMapPin', () => {
  const places = [place('b1', -33.9, 18.4), place('b2', -26.2, 28.0)];
  const list = mapPins([pin('a1', 'b1'), pin('a2', 'b1')], places);
  const [first, second] = list as [MapPin, MapPin];

  it('replaces the entry with the same id, in place', () => {
    const edited = mapPins([pin('a1', 'b2')], places)[0]!;
    const next = withMapPin(list, edited);

    expect(next).toEqual([edited, second]);
  });

  it('adds a Pin with a new id at the end', () => {
    const added = mapPins([pin('a3', 'b2')], places)[0]!;

    expect(withMapPin(list, added)).toEqual([first, second, added]);
  });

  it('does not change its input', () => {
    const added = mapPins([pin('a3', 'b2')], places)[0]!;
    const before = structuredClone(list);

    withMapPin(list, added);

    expect(list).toEqual(before);
  });
});
