import { describe, expect, it } from 'vitest';

import type { PolityLookup } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { PersonView } from '@ks/lib/domain/persons/types.ts';
import type { Pin } from '@ks/lib/domain/pins/types.ts';
import type { Place } from '@ks/lib/domain/places/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import { pinDetails } from '@ks/lib/domain/pins/pin-details.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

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

const person = {
  givenNames: 'Ana Maria',
  id: parsePersonId(PERSON_ID)!,
  living: false,
  notes: 'A person note',
  surname: 'Smit',
  version: 4,
} as unknown as PersonView;

const place: Place = {
  id: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  latitude: -29.12,
  longitude: 26.21,
  precision: 'town',
  version: 3,
};

// The names of the Place, and the `version` that the same read gave with them.
const NAMES = {
  names: placeNamesInputSchema.parse({
    names: [{ from: '1820', name: 'Port Elizabeth', to: '2021' }],
    placeId: place.id,
  }).names,
  version: 4,
};

const EMPTY: PolityLookup = { boundaries: [], names: [] };

// A square that holds `place`, valid from 1840.
const HOLDING: PolityLookup = {
  boundaries: [
    {
      geometry: {
        coordinates: [
          [
            [
              [26, -30],
              [27, -30],
              [27, -29],
              [26, -29],
              [26, -30],
            ],
          ],
        ],
        type: 'MultiPolygon',
      },
      polity: 'p1' as PolityLookup['names'][number]['polity'],
      validFrom: toDay('1840-01-01'),
      validTo: null,
    },
  ],
  names: [
    {
      name: 'Orange River Sovereignty',
      polity: 'p1' as PolityLookup['names'][number]['polity'],
      validFrom: toDay('1840-01-01'),
      validTo: null,
    },
  ],
};

describe('pinDetails', () => {
  // PIN-05
  it('computes the chain on each read, so new boundary data shows with no edit of the Pin', () => {
    const before = pinDetails(pin, person, place, NAMES, EMPTY).chain;
    const after = pinDetails(pin, person, place, NAMES, HOLDING).chain;

    expect(before.flatMap(({ rows }) => rows)).toEqual([]);
    expect(after.flatMap(({ rows }) => rows.map(({ name }) => name))).toEqual([
      'Orange River Sovereignty',
    ]);
  });

  // PIN-05
  it('clips the chain by the birth of the Person', () => {
    const born = {
      ...person,
      birth: fuzzyDateOf('EXACT', '1849-01-01'),
    } as unknown as PersonView;
    const [first] = pinDetails(
      { ...pin, date: fuzzyDateOf('BEF', '1850-03-04') },
      born,
      place,
      NAMES,
      EMPTY
    ).chain;

    expect(first.validFrom).toBe(toDay('1849-01-01'));
  });

  // PIN-05, PIN-10
  it('gives a Pin with no Place of its own an empty chain, and the precision and names of the inferred Place', () => {
    const inferred: Pin = { ...pin, placeId: undefined };
    const details = pinDetails(inferred, person, place, NAMES, HOLDING);

    expect(details.chain).toEqual([]);
    expect(details).toMatchObject({
      address: '1 Church Street',
      placeNames: NAMES.names,
      placeVersion: 4,
      precision: 'town',
    });
  });

  it('holds only the names, the event type, the address, the precision and the names of the Place with their version', () => {
    const details = pinDetails(pin, person, place, NAMES, EMPTY);

    expect(Object.keys(details).sort()).toEqual([
      'address',
      'chain',
      'eventType',
      'givenNames',
      'placeNames',
      'placeVersion',
      'precision',
      'surname',
    ]);
    expect(details).toEqual({
      address: '1 Church Street',
      chain: details.chain,
      eventType: 'baptism',
      givenNames: 'Ana Maria',
      placeNames: NAMES.names,
      placeVersion: 4,
      precision: 'town',
      surname: 'Smit',
    });
  });
});
