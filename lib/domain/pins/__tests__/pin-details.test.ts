import { describe, expect, it } from 'vitest';

import type { PolityLookup } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { PersonView } from '@ks/lib/domain/persons/types.ts';
import type { Pin } from '@ks/lib/domain/pins/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { parsePersonId } from '@ks/lib/domain/ids/ids.mts';
import {
  BAPTISM_PIN,
  HOLDING_SQUARE,
  PERSON_ID,
  TOWN_PLACE,
} from '@ks/lib/domain/pins/__tests__/detail-fixtures';
import { pinDetails } from '@ks/lib/domain/pins/pin-details.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// PIN-02, NFR-10. Data is synthetic.
const pin = BAPTISM_PIN;

const person = {
  givenNames: 'Ana Maria',
  id: parsePersonId(PERSON_ID)!,
  living: false,
  notes: 'A person note',
  surname: 'Smit',
  version: 4,
} as unknown as PersonView;

const place = TOWN_PLACE;

// The names of the Place, and the `version` that the same read gave with them.
const NAMES = {
  names: placeNamesInputSchema.parse({
    names: [{ from: '1820', name: 'Port Elizabeth', to: '2021' }],
    placeId: place.id,
  }).names,
  version: 4,
};

const EMPTY: PolityLookup = {
  boundaries: [],
  names: [],
  parents: [],
  types: [],
};

// A square that holds `place`, valid from 1840.
const HOLDING: PolityLookup = {
  boundaries: [
    {
      geometry: HOLDING_SQUARE,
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
  parents: [],
  types: [],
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
