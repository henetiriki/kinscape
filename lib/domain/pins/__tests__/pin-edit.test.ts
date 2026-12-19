import { describe, expect, it } from 'vitest';

import type { Pin } from '@ks/lib/domain/pins/types.ts';
import type { Place } from '@ks/lib/domain/places/types.ts';

import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import {
  placeIdOf,
  spannedPinOf,
} from '@ks/lib/domain/pins/__tests__/map-pin.ts';
import { inferredOf, pinEditFields } from '@ks/lib/domain/pins/pin-edit.mts';

// PIN-02, NFR-10. Data is synthetic.
const PERSON_ID = '01900000-0000-7000-8000-0000000000a1';

const pin: Pin = {
  address: '1 Church Street',
  date: fuzzyDateOf('EXACT', '1850-03-04'),
  eventType: 'baptism',
  id: parsePinId('01900000-0000-7000-b000-0000000000d1')!,
  notes: 'A private note',
  personId: parsePersonId(PERSON_ID)!,
  placeId: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  sources: 'A parish register',
  version: 2,
};

const place: Place = {
  id: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  latitude: -29.12,
  longitude: 26.21,
  precision: 'town',
  version: 3,
};

describe('pinEditFields', () => {
  it('holds the fields of the form and no Pin id or Place id', () => {
    const fields = pinEditFields(pin, place);

    expect(Object.keys(fields).sort()).toEqual([
      'address',
      'date',
      'eventType',
      'latitude',
      'longitude',
      'notes',
      'personId',
      'precision',
      'sources',
      'version',
    ]);
    expect(fields).toEqual({
      address: '1 Church Street',
      date: '4 MAR 1850',
      eventType: 'baptism',
      latitude: -29.12,
      longitude: 26.21,
      notes: 'A private note',
      personId: PERSON_ID,
      precision: 'town',
      sources: 'A parish register',
      version: 2,
    });
  });

  // PIN-10
  it('leaves out the point and precision for a Pin with no Place', () => {
    const fields = pinEditFields({ ...pin, placeId: undefined });

    expect(Object.keys(fields).sort()).toEqual([
      'address',
      'date',
      'eventType',
      'notes',
      'personId',
      'sources',
      'version',
    ]);
  });

  // PIN-10, NFR-10
  it('copies the event type, the date parts and the Place name of the giving Pin, and no id', () => {
    const fields = pinEditFields({ ...pin, placeId: undefined }, undefined, {
      giver: { ...pin, date: fuzzyDateOf('ABT', '1850') },
      placeName: 'Graaff-Reinet',
    });

    expect(fields.inferred).toEqual({
      date1: '1850',
      eventType: 'baptism',
      placeName: 'Graaff-Reinet',
      qualifier: 'ABT',
    });
  });

  // PIN-10
  it('leaves out the Place name when the giving Place has none on the day', () => {
    const fields = pinEditFields({ ...pin, placeId: undefined }, undefined, {
      giver: pin,
    });

    expect(fields.inferred).toEqual({
      date1: '1850-03-04',
      eventType: 'baptism',
      qualifier: 'EXACT',
    });
  });

  // PIN-10
  it('keeps date2 of a giving Pin with two dates', () => {
    const fields = pinEditFields({ ...pin, placeId: undefined }, undefined, {
      giver: { ...pin, date: fuzzyDateOf('BET', '1850', '1855') },
    });

    expect(fields.inferred).toMatchObject({ date2: '1855', qualifier: 'BET' });
  });
});

describe('inferredOf', () => {
  const place = placeIdOf('c1');
  const born = spannedPinOf('birth', 'ABT', '1850', {
    id: 'a1',
    placeId: place,
  });
  const later = spannedPinOf('residence', 'EXACT', '1860', { id: 'a2' });

  // PIN-10
  it('gives the Pin that gives the Place and the first order day of the edited Pin', () => {
    expect(inferredOf([later, born], later.id)).toEqual({
      day: later.span.validFrom,
      giver: born,
    });
  });

  // PIN-10
  it('gives nothing for a Pin with its own Place', () => {
    expect(inferredOf([later, born], born.id)).toBeUndefined();
  });

  // PIN-10
  it('gives nothing for an Unmapped pin', () => {
    expect(inferredOf([later], later.id)).toBeUndefined();
  });
});
