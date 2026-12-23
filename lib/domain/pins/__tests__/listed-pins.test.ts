import { describe, expect, it } from 'vitest';

import type { PolityLookup } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type { spanOf } from '@ks/lib/domain/pins/span.mts';
import type { PinEventType, SpannedPin } from '@ks/lib/domain/pins/types.ts';
import type { NamedPlace, PlaceName } from '@ks/lib/domain/places/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { parsePlaceId } from '@ks/lib/domain/ids/ids.mts';
import {
  BAPTISM_ID_ORDERS,
  baptismsBeforeBirth,
} from '@ks/lib/domain/pins/__tests__/baptisms';
import { HOLDING_SQUARE } from '@ks/lib/domain/pins/__tests__/detail-fixtures';
import { spannedPinOf } from '@ks/lib/domain/pins/__tests__/map-pin.ts';
import { listedPins } from '@ks/lib/domain/pins/listed-pins.mts';

// EXP-05, PIN-05. Data is synthetic.
const PLACE_ID = parsePlaceId('01900000-0000-7000-a000-0000000000c1')!;

type Options = {
  date2?: string;
  id?: string;
  life?: Parameters<typeof spanOf>[1];
  placeId?: NamedPlace['id'];
};

const pinOf = (
  eventType: PinEventType,
  qualifier: Qualifier,
  date1: string,
  { placeId = PLACE_ID, ...rest }: Options = {}
): SpannedPin =>
  spannedPinOf(eventType, qualifier, date1, { ...rest, placeId });

const placeOf = (names: PlaceName[] = []): NamedPlace => ({
  id: PLACE_ID,
  latitude: -29.5,
  longitude: 26.5,
  names,
  precision: 'town',
  version: 2,
});

const POLITY = (name: string) =>
  name as PolityLookup['names'][number]['polity'];

const square = (polity: string, from: string, to: null | string) => ({
  geometry: HOLDING_SQUARE,
  polity: POLITY(polity),
  validFrom: toDay(from),
  validTo: to === null ? null : toDay(to),
});

// The Place is called "Old name" until 1859 and "New name" from 1860.
const OLD_THEN_NEW_NAME = [
  { from: undefined, name: 'Old name', to: fuzzyDateOf('EXACT', '1859') },
  { from: fuzzyDateOf('EXACT', '1860'), name: 'New name', to: undefined },
] as unknown as PlaceName[];

const EMPTY: PolityLookup = {
  boundaries: [],
  names: [],
  parents: [],
  types: [],
};

// One square that changes polity on 1860-01-01.
const BORDER: PolityLookup = {
  boundaries: [
    square('p1', '1840-01-01', '1860-01-01'),
    square('p2', '1860-01-01', null),
  ],
  names: [
    { ...square('p1', '1840-01-01', null), name: 'Sovereignty' },
    { ...square('p2', '1860-01-01', null), name: 'Free State' },
  ].map(({ name, polity, validFrom, validTo }) => ({
    name,
    polity,
    validFrom,
    validTo,
  })),
  parents: [],
  types: [],
};

const rowNames = (chain: { rows: { name: string }[] }[]) =>
  chain.flatMap(({ rows }) => rows.map(({ name }) => name));

describe('listedPins', () => {
  it('gives the fields of a MapPin, the chain and no Pin note or source', () => {
    const [listed] = listedPins(
      [pinOf('baptism', 'EXACT', '1850-03-04')],
      [placeOf()],
      EMPTY
    ).pins;

    expect(Object.keys(listed).sort()).toEqual([
      'chain',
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
    expect(listed).toMatchObject({
      date1: '1850-03-04',
      eventType: 'baptism',
      latitude: -29.5,
      longitude: 26.5,
      qualifier: 'EXACT',
    });
  });

  it('gives a part for each polity of a span that crosses a border change', () => {
    const pin = pinOf('residence', 'FROM', '1850', { date2: '1870' });
    const [listed] = listedPins([pin], [placeOf()], BORDER).pins;

    expect(listed.chain).toHaveLength(2);
    expect(rowNames(listed.chain)).toEqual(['Sovereignty', 'Free State']);
  });

  it('gives the chain of the date for a Pin dated after the death', () => {
    const pin = pinOf('residence', 'EXACT', '1930-01-01', {
      life: { death: fuzzyDateOf('EXACT', '1921-01-01') },
    });
    const [listed] = listedPins([pin], [placeOf()], BORDER).pins;

    expect(rowNames(listed.chain)).toEqual(['Free State']);
  });

  it('sorts BEF 1850, 1850 and AFT 1850 in that order', () => {
    const pins = [
      pinOf('baptism', 'AFT', '1850', { id: 'a1' }),
      pinOf('baptism', 'EXACT', '1850', { id: 'a2' }),
      pinOf('baptism', 'BEF', '1850', { id: 'a3' }),
    ];

    expect(
      listedPins(pins, [placeOf()], EMPTY).pins.map(
        ({ qualifier }) => qualifier
      )
    ).toEqual(['BEF', 'EXACT', 'AFT']);
  });

  it.each(BAPTISM_ID_ORDERS)(
    'lists the Baptism of 1848 first for a Person born in 1850, ids %s and %s',
    (idOf1848, idOf1849) => {
      const { early, late } = baptismsBeforeBirth(
        (id, date, life) => pinOf('baptism', 'EXACT', date, { id, life }),
        idOf1848,
        idOf1849
      );

      expect(
        listedPins([late, early], [placeOf()], EMPTY).pins.map(({ id }) => id)
      ).toEqual([early.id, late.id]);
    }
  );

  it('gives the Place name valid on the first day of the span', () => {
    const names: PlaceName[] = [
      { from: undefined, name: 'Old name', to: fuzzyDateOf('EXACT', '1859') },
      { from: fuzzyDateOf('EXACT', '1860'), name: 'New name', to: undefined },
    ] as unknown as PlaceName[];
    const early = pinOf('residence', 'FROM', '1850', { date2: '1870' });
    const late = pinOf('baptism', 'EXACT', '1865-01-01', { id: 'a2' });

    expect(
      listedPins([early, late], [placeOf(names)], EMPTY).pins.map(
        ({ placeName }) => placeName
      )
    ).toEqual(['Old name', 'New name']);
  });

  it('gives the name valid on the date of a Pin with an empty span', () => {
    const names = OLD_THEN_NEW_NAME;
    const pin = pinOf('residence', 'EXACT', '1865-01-01', {
      life: { death: fuzzyDateOf('EXACT', '1855-01-01') },
    });

    expect(listedPins([pin], [placeOf(names)], EMPTY).pins[0].placeName).toBe(
      'New name'
    );
  });

  it('gives no placeName for a Place with no name', () => {
    const [listed] = listedPins(
      [pinOf('baptism', 'EXACT', '1850-03-04')],
      [placeOf()],
      EMPTY
    ).pins;

    expect('placeName' in listed).toBe(false);
  });

  it('omits a Pin whose Place is not in the list', () => {
    const other = parsePlaceId('01900000-0000-7000-a000-0000000000c2')!;

    expect(
      listedPins(
        [pinOf('baptism', 'EXACT', '1850-03-04', { placeId: other })],
        [placeOf()],
        EMPTY
      )
    ).toEqual({ pins: [], unmapped: [] });
  });

  // PIN-05, PIN-10
  it('gives a Pin with an inferred Place an empty chain, and the Pin that gave the Place', () => {
    const giver = pinOf('residence', 'EXACT', '1840-01-01', { id: 'a1' });
    const taker = {
      ...pinOf('baptism', 'EXACT', '1850-01-01', { id: 'a2' }),
      placeId: undefined,
    };
    const { pins, unmapped } = listedPins([giver, taker], [placeOf()], BORDER);

    expect(unmapped).toEqual([]);
    expect(pins.map(({ chain }) => rowNames(chain).length)).toEqual([1, 0]);
    expect(pins[1]).toMatchObject({
      chain: [],
      inferredFrom: giver.id,
      latitude: -29.5,
      placeId: PLACE_ID,
    });
  });

  // D9
  it('gives a Pin with an inferred Place the name of that Place on its own first day', () => {
    const names = OLD_THEN_NEW_NAME;
    const giver = pinOf('residence', 'EXACT', '1850-01-01', { id: 'a1' });
    const taker = {
      ...pinOf('baptism', 'EXACT', '1865-01-01', { id: 'a2' }),
      placeId: undefined,
    };

    expect(
      listedPins([giver, taker], [placeOf(names)], EMPTY).pins.map(
        ({ placeName }) => placeName
      )
    ).toEqual(['Old name', 'New name']);
  });

  // PIN-10
  it('gives the Pins of a Person with no Place as unmapped, in order, with no chain', () => {
    const late = {
      ...pinOf('baptism', 'EXACT', '1860-01-01', { id: 'a1' }),
      placeId: undefined,
    };
    const early = {
      ...pinOf('baptism', 'EXACT', '1850-01-01', { id: 'a2' }),
      placeId: undefined,
    };
    const { pins, unmapped } = listedPins([late, early], [placeOf()], EMPTY);

    expect(pins).toEqual([]);
    expect(unmapped.map(({ id }) => id)).toEqual([early.id, late.id]);
    expect(unmapped[0]).not.toHaveProperty('chain');
  });
});
