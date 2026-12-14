import { describe, expect, it } from 'vitest';

import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type { FoundPlace } from '@ks/lib/domain/places/types.ts';

import {
  peopleGroup,
  placeLine,
  placesGroup,
} from '@ks/features/people/components/searchRows';
import { person as blank } from '@ks/lib/domain/persons/__tests__/person';

// EXP-04
const person = (id: string, fields: Partial<PersonSummary> = {}) =>
  blank({
    born: '1850',
    bornReading: 'In 1850',
    givenNames: 'Maria',
    id,
    surname: 'Rossouw',
    ...fields,
  });

describe('peopleGroup', () => {
  it('matches part of a name', () => {
    const group = peopleGroup(
      [person('p1'), person('p2', { surname: 'Botha' })],
      'ross'
    );

    expect(group.heading).toBe('People');
    expect(group.id).toBe('people');
    expect(group.rows.map(({ id }) => id)).toEqual(['p1']);
    expect(group.more).toBeUndefined();
  });

  it('matches a maiden name', () => {
    const group = peopleGroup(
      [person('p1', { maidenName: 'Venter', surname: 'Botha' })],
      'vent'
    );

    expect(group.rows).toHaveLength(1);
    expect(group.rows[0]).toMatchObject({
      kind: 'person',
      props: { maidenName: 'Venter', matchedVariant: undefined },
    });
  });

  it('matches a variant and gives it to the row', () => {
    const group = peopleGroup(
      [person('p1', { variants: ['Rosouw'] })],
      'rosou'
    );

    expect(group.rows[0]).toMatchObject({
      props: { matchedVariant: 'Rosouw' },
    });
  });

  it('gives the names and the dates to a row', () => {
    const [row] = peopleGroup([person('p1', { died: '1920' })], 'maria').rows;

    expect(row).toMatchObject({
      id: 'p1',
      kind: 'person',
      props: {
        born: '1850',
        bornReading: 'In 1850',
        died: '1920',
        givenNames: 'Maria',
        surname: 'Rossouw',
      },
    });
  });

  it('shows 5 rows and a "more" line for 8 matches', () => {
    const people = Array.from({ length: 8 }, (_, index) =>
      person(`p${index}`, { givenNames: `Maria ${index}` })
    );
    const group = peopleGroup(people, 'maria');

    expect(group.rows).toHaveLength(5);
    expect(group.rows.map(({ id }) => id)).toEqual([
      'p0',
      'p1',
      'p2',
      'p3',
      'p4',
    ]);
    expect(group.more).toBe('3 more: type more letters');
  });

  it('gives no "more" line for exactly 5 matches', () => {
    const people = Array.from({ length: 5 }, (_, index) => person(`p${index}`));

    expect(peopleGroup(people, 'maria').more).toBeUndefined();
  });

  it('gives no rows for no match', () => {
    expect(peopleGroup([person('p1')], 'zzz').rows).toEqual([]);
  });
});

const found = (
  n: number,
  fields: Partial<FoundPlace> = {},
  precision: 'farm' | 'town' = 'farm'
): FoundPlace => ({
  name: `Riet ${n}`,
  place: {
    id: `place-${n}` as PlaceId,
    latitude: -33,
    longitude: 18,
    names: [],
    precision,
    version: 1,
  },
  ...fields,
});

// EXP-04 (M3.3.12)
describe('placeLine', () => {
  const at = { latitude: -33, longitude: 18 };

  it('reads the precision, " · " and the Polity', () => {
    expect(placeLine({ ...at, precision: 'farm' }, () => 'Cape Colony')).toBe(
      'Farm · Cape Colony'
    );
  });

  it('reads the precision alone with no Polity', () => {
    expect(placeLine({ ...at, precision: 'town' }, () => undefined)).toBe(
      'Town or city'
    );
  });
});

describe('placesGroup', () => {
  it('gives the heading, the name, the "also" note and the line', () => {
    const group = placesGroup([found(1, { also: 'Gqeberha' })], () => 'Cape');

    expect(group).toMatchObject({ heading: 'Places', id: 'places' });
    expect(group.more).toBeUndefined();
    expect(group.rows).toEqual([
      {
        id: 'place-1',
        kind: 'place',
        props: { also: 'Gqeberha', line: 'Farm · Cape', name: 'Riet 1' },
      },
    ]);
  });

  it('shows the precision only when no Polity gives a name (D12)', () => {
    const [row] = placesGroup([found(1, {}, 'town')], () => undefined).rows;

    expect(row).toMatchObject({ props: { line: 'Town or city' } });
  });

  it('asks for the Polity at the point of each Place (D5)', () => {
    const points: unknown[] = [];

    placesGroup([found(1)], point => {
      points.push(point);

      return undefined;
    });

    expect(points).toMatchObject([{ latitude: -33, longitude: 18 }]);
  });

  it('shows 5 rows and a "more" line for 8 matches', () => {
    const places = Array.from({ length: 8 }, (_, index) => found(index));
    const group = placesGroup(places, () => undefined);

    expect(group.rows).toHaveLength(5);
    expect(group.more).toBe('3 more: type more letters');
  });

  it('gives no "more" line for exactly 5 matches', () => {
    const places = Array.from({ length: 5 }, (_, index) => found(index));

    expect(placesGroup(places, () => undefined).more).toBeUndefined();
  });

  it('asks for no Polity of a row that does not show', () => {
    let calls = 0;

    placesGroup(
      Array.from({ length: 8 }, (_, index) => found(index)),
      () => {
        calls += 1;

        return undefined;
      }
    );

    expect(calls).toBe(5);
  });
});
