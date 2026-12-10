import { describe, expect, it } from 'vitest';

import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type { NamedPlace } from '@ks/lib/domain/places/types.ts';

import { namedPlaces } from '@ks/lib/domain/places/names.mts';
import {
  MAX_PLACE_NAMES,
  placeNamesInputSchema,
} from '@ks/lib/domain/places/schemas.mts';

// EXP-04. Data is synthetic.

const PLACE = '01900000-0000-7000-a000-0000000000c1';
const input = (names: unknown[]) => ({ names, placeId: PLACE });
const pathsOf = (value: unknown) => {
  const result = placeNamesInputSchema.safeParse(value);

  return result.success ? [] : result.error.issues.map(issue => issue.path);
};

describe('placeNamesInputSchema', () => {
  it('parses a name with From and To dates into Fuzzy dates', () => {
    const parsed = placeNamesInputSchema.parse(
      input([
        { from: '2021', name: ' Gqeberha ' },
        { name: 'PE', to: '1820' },
      ])
    );

    expect(parsed.names[0].name).toBe('Gqeberha');
    expect(parsed.names[0].from?.date1).toBe('2021');
    expect(parsed.names[1].to?.date1).toBe('1820');
  });

  it('accepts no names', () => {
    expect(placeNamesInputSchema.parse(input([])).names).toEqual([]);
  });

  it('refuses an empty name on the name field', () => {
    expect(pathsOf(input([{ name: '  ' }]))).toEqual([['names', 0, 'name']]);
  });

  it('refuses a To before its From on the To field', () => {
    expect(pathsOf(input([{ from: '1850', name: 'A', to: '1820' }]))).toEqual([
      ['names', 0, 'to'],
    ]);
  });

  it('accepts From 1850 and To 1850', () => {
    expect(pathsOf(input([{ from: '1850', name: 'A', to: '1850' }]))).toEqual(
      []
    );
  });

  it('refuses 21 names on the list', () => {
    const names = Array.from({ length: MAX_PLACE_NAMES + 1 }, () => ({
      name: 'A',
    }));

    expect(pathsOf(input(names))).toEqual([['names']]);
  });

  it('refuses a name of 201 characters on that name', () => {
    expect(pathsOf(input([{ name: 'a'.repeat(201) }]))).toEqual([
      ['names', 0, 'name'],
    ]);
  });

  it('accepts two names with the same text and other dates', () => {
    expect(
      pathsOf(
        input([
          { name: 'A', to: '1900' },
          { from: '1950', name: 'A' },
        ])
      )
    ).toEqual([]);
  });

  it('refuses a key it does not know', () => {
    expect(pathsOf({ ...input([]), treeId: PLACE })).toHaveLength(1);
  });

  it('refuses a Place id that is not a UUID', () => {
    expect(pathsOf({ names: [], placeId: 'x' })).toEqual([['placeId']]);
  });
});

describe('namedPlaces', () => {
  const place = (id: string) => ({
    id: id as PlaceId,
    latitude: -33.9,
    longitude: 18.4,
    precision: 'town' as const,
    version: 1,
  });
  const names = placeNamesInputSchema.parse(
    input([{ name: 'Gqeberha' }])
  ).names;

  it('joins names to their Place and drops a Place with no name', () => {
    const other = '01900000-0000-7000-a000-0000000000c2';
    const joined: NamedPlace[] = namedPlaces(
      [place(PLACE), place(other)],
      [{ names, placeId: PLACE as PlaceId, version: 1 }]
    );

    expect(joined).toEqual([{ ...place(PLACE), names }]);
  });

  // EXP-04: the version of the names read guards a save, so a newer Place read must not replace it.
  it('takes the version from the names, not from the Place read', () => {
    const joined = namedPlaces(
      [{ ...place(PLACE), version: 3 }],
      [{ names, placeId: PLACE as PlaceId, version: 2 }]
    );

    expect(joined.map(entry => entry.version)).toEqual([2]);
  });

  it('drops a name list of a Place that is not listed', () => {
    expect(
      namedPlaces([], [{ names, placeId: PLACE as PlaceId, version: 1 }])
    ).toEqual([]);
  });
});
