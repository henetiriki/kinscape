import { describe, expect, it } from 'vitest';

import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type { NamedPlace } from '@ks/lib/domain/places/types.ts';

import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { matchPlaces, rowsOn } from '@ks/lib/domain/places/find.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// EXP-04. Data is synthetic.

const id = (n: number) => `01900000-0000-7000-a000-00000000000${n}` as PlaceId;
const placeOf = (
  n: number,
  ...names: { from?: string; name: string; to?: string }[]
): NamedPlace => ({
  id: id(n),
  latitude: -33,
  longitude: 18,
  names: placeNamesInputSchema.parse({ names, placeId: id(n) }).names,
  precision: 'town',
  version: 1,
});
const in2022 = asDay(toDay('2022-06-01'));
const findPlaces = (places: NamedPlace[], text: string, day: Day) =>
  rowsOn(matchPlaces(places, text), day);
const rows = (places: NamedPlace[], text: string) =>
  findPlaces(places, text, in2022).map(({ also, name }) => ({ also, name }));

const PE = placeOf(
  1,
  { name: 'Port Elizabeth', to: '2020' },
  { from: '2021', name: 'Gqeberha' }
);

describe('findPlaces', () => {
  it('matches part of a name, with no case and no accents', () => {
    const places = [placeOf(2, { name: 'Rietfontein' })];

    expect(rows(places, 'riet')).toEqual([{ name: 'Rietfontein' }]);
    expect(rows([placeOf(3, { name: 'Élan' })], 'elan')).toHaveLength(1);
    expect(rows(places, 'xyz')).toEqual([]);
  });

  it('matches on any name of a Place', () => {
    expect(rows([PE], 'gqe')).toHaveLength(1);
    expect(rows([PE], 'elizabeth')).toHaveLength(1);
  });

  it('shows the name on the Map date with the other name as "also"', () => {
    expect(rows([PE], 'port')).toEqual([
      { also: 'Gqeberha', name: 'Port Elizabeth' },
    ]);
  });

  it('shows the name on the Map date with no "also" when it matches (D7)', () => {
    expect(rows([PE], 'e')).toEqual([{ also: undefined, name: 'Gqeberha' }]);
  });

  it('sorts by the row name, then by the id (D7)', () => {
    const places = [
      placeOf(5, { name: 'Riet' }),
      placeOf(4, { name: 'Riet' }),
      placeOf(3, { name: 'Aberdeen' }),
    ];

    expect(
      findPlaces(places, 'e', in2022).map(({ place }) => place.id)
    ).toEqual([id(3), id(4), id(5)]);
  });

  it('lists no Place for an empty text', () => {
    expect(findPlaces([PE], '  ', in2022)).toEqual([]);
  });

  it('keeps the Place in each match', () => {
    expect(findPlaces([PE], 'port', in2022)[0].place).toBe(PE);
  });
});
