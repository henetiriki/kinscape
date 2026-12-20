import { describe, expect, it } from 'vitest';

import type { UnmappedPin } from '@ks/lib/domain/pins/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  personIdOf,
  pinIdOf,
  pinOf,
  unmappedOf,
} from '@ks/lib/domain/pins/__tests__/map-pin.ts';
import { oceanRows } from '@ks/lib/domain/pins/ocean-list.mts';
import { shownPins } from '@ks/lib/domain/pins/shown.mts';

const unmapped = (
  date: string,
  id: string,
  person: string,
  event: 'baptism' | 'residence' = 'baptism'
): UnmappedPin => ({
  ...unmappedOf(pinOf(event, 'EXACT', date, { id })),
  personId: personIdOf(person),
});

const names = new Map([
  [personIdOf('d1'), { givenNames: 'Anna', surname: 'Joubert' }],
  [personIdOf('d2'), { givenNames: 'Piet', surname: 'Du Toit' }],
]);

const idsOf = (pins: UnmappedPin[], day: string, known = names) =>
  oceanRows(shownPins(pins, 5), toDay(day), known).map(({ id }) => id);

describe('oceanRows', () => {
  // EXP-05
  it('sorts by date, then by surname, as 1896, Du Toit, Joubert', () => {
    const pins = [
      unmapped('1897-06-01', 'a1', 'd1'),
      unmapped('1897-06-01', 'a2', 'd2'),
      unmapped('1896-06-01', 'a3', 'd1'),
    ];

    expect(idsOf(pins, '1897-01-01')).toEqual([
      pinIdOf('a3'),
      pinIdOf('a2'),
      pinIdOf('a1'),
    ]);
  });

  // EXP-05
  it('sorts two Pins of one Person and date by id', () => {
    const pins = [
      unmapped('1897-06-01', 'a2', 'd1'),
      unmapped('1897-06-01', 'a1', 'd1'),
    ];

    expect(idsOf(pins, '1897-01-01')).toEqual([pinIdOf('a1'), pinIdOf('a2')]);
  });

  // EXP-05
  it('sorts a Person with no loaded name as an empty name', () => {
    const pins = [
      unmapped('1897-06-01', 'a1', 'd1'),
      unmapped('1897-06-01', 'a2', 'd3'),
    ];

    expect(idsOf(pins, '1897-01-01')).toEqual([pinIdOf('a2'), pinIdOf('a1')]);
    expect(idsOf(pins, '1897-01-01', new Map())).toEqual([
      pinIdOf('a1'),
      pinIdOf('a2'),
    ]);
  });

  // PIN-10
  it('keeps only the Pins that show on the day', () => {
    const pins = [
      unmapped('1850-06-01', 'a1', 'd1'),
      unmapped('1897-06-01', 'a2', 'd1'),
    ];

    expect(idsOf(pins, '1897-01-01')).toEqual([pinIdOf('a2')]);
  });
});
