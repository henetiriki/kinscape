import { describe, expect, it } from 'vitest';

import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type { NamedPlace, PlaceName } from '@ks/lib/domain/places/types.ts';

import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { pinPlaceOn } from '@ks/lib/domain/places/pin-place.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// EXP-04. Data is synthetic.

const ID = '01900000-0000-7000-a000-0000000000c1' as PlaceId;
const OTHER = '01900000-0000-7000-a000-0000000000c2' as PlaceId;
const namesOf = (
  ...names: { from?: string; name: string; to?: string }[]
): PlaceName[] => placeNamesInputSchema.parse({ names, placeId: ID }).names;
const placeOf = (id: NamedPlace['id'], names: PlaceName[]) =>
  ({
    id,
    latitude: -33.9,
    longitude: 25.6,
    names,
    precision: 'town',
    version: 1,
  }) as NamedPlace;
const on = (year: string) => asDay(toDay(`${year}-01-01`));

const ELIZABETH = [
  placeOf(
    ID,
    namesOf(
      { from: '1820', name: 'Port Elizabeth', to: '2021' },
      { from: '2021', name: 'Gqeberha' }
    )
  ),
];

describe('pinPlaceOn', () => {
  it('gives the valid name with no span on 1950', () => {
    expect(pinPlaceOn(ELIZABETH, ID, on('1950'))).toEqual({
      name: 'Port Elizabeth',
    });
  });

  it('gives the name that follows on 2022', () => {
    expect(pinPlaceOn(ELIZABETH, ID, on('2022'))).toEqual({
      name: 'Gqeberha',
    });
  });

  it('gives the nearest name and its span on 1790', () => {
    expect(pinPlaceOn(ELIZABETH, ID, on('1790'))).toEqual({
      name: 'Port Elizabeth',
      span: '1820–2021',
    });
  });

  it('reads a Fuzzy From as "from c. 1850"', () => {
    const places = [
      placeOf(ID, namesOf({ from: 'ABT 1850', name: 'Rietfontein' })),
    ];

    expect(pinPlaceOn(places, ID, on('1800'))).toEqual({
      name: 'Rietfontein',
      span: 'from c. 1850',
    });
  });

  it('reads a name with only a To as "to 2021"', () => {
    const places = [placeOf(ID, namesOf({ name: 'Old', to: '2021' }))];

    expect(pinPlaceOn(places, ID, on('2030'))).toEqual({
      name: 'Old',
      span: 'to 2021',
    });
  });

  it('gives the first saved name of a tie', () => {
    const places = [
      placeOf(ID, namesOf({ name: 'First' }, { name: 'Second' })),
    ];

    expect(pinPlaceOn(places, ID, on('1950'))).toEqual({ name: 'First' });
  });

  it('gives no line for a Place with no name', () => {
    expect(pinPlaceOn(ELIZABETH, OTHER, on('1950'))).toBeUndefined();
    expect(pinPlaceOn([placeOf(ID, [])], ID, on('1950'))).toBeUndefined();
  });

  it('gives no line while the Places are not loaded', () => {
    expect(pinPlaceOn(undefined, ID, on('1950'))).toBeUndefined();
  });
});
