import { describe, expect, it } from 'vitest';

import type { PolityLookup } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { Pin } from '@ks/lib/domain/pins/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { chainOf, chainRowsOf, savedText } from '@ks/lib/domain/pins/chain.mts';

const row = (name: string) => ({ name, polity: name });
const part = (from: string, to: null | string, ...names: string[]) => ({
  rows: names.map(row),
  validFrom: toDay(from),
  validTo: to === null ? null : toDay(to),
});

describe('chainRowsOf', () => {
  // PIN-05
  it('gives names only for one part', () => {
    expect(
      chainRowsOf([part('1950-01-01', '1951-01-01', 'Orange Free State')])
    ).toEqual([{ name: 'Orange Free State' }]);
  });

  // PIN-05
  it('gives each row its days for more parts', () => {
    expect(
      chainRowsOf([
        part('1990-01-01', '1994-04-27', 'Transvaal'),
        part('1994-04-27', '1995-07-03', 'Gauteng'),
      ])
    ).toEqual([
      { days: '1 January 1990 – 26 April 1994', name: 'Transvaal' },
      { days: '27 April 1994 – 2 July 1995', name: 'Gauteng' },
    ]);
  });

  // PIN-05
  it('names a part with no row', () => {
    expect(
      chainRowsOf([
        part('1905-01-01', '1910-05-31'),
        part('1910-05-31', '1912-01-01', 'Transvaal'),
      ])
    ).toEqual([
      { days: '1 January 1905 – 30 May 1910', name: 'No boundary known' },
      { days: '31 May 1910 – 31 December 1911', name: 'Transvaal' },
    ]);
  });

  // PIN-05
  it('gives an empty list if no part has a row', () => {
    expect(chainRowsOf([part('1850-01-01', '1851-01-01')])).toEqual([]);
  });

  it('gives a row for a part with two names and no end', () => {
    expect(
      chainRowsOf([
        part('1990-01-01', '1991-01-01', 'A'),
        part('1991-01-01', null, 'B', 'C'),
      ])
    ).toEqual([
      { days: '1 January 1990 – 31 December 1990', name: 'A' },
      { days: 'From 1 January 1991', name: 'B, C' },
    ]);
  });
});

describe('savedText', () => {
  // PIN-05
  it('names one polity', () => {
    expect(
      savedText([
        part('1900-01-01', '1910-01-01'),
        part('1910-01-01', '1920-01-01', 'Transvaal'),
      ])
    ).toBe('Pin saved. Transvaal');
  });

  // PIN-05
  it('counts different names', () => {
    expect(
      savedText([
        part('1990-01-01', '1994-04-27', 'Transvaal'),
        part('1994-04-27', '1995-07-03', 'PWV'),
        part('1995-07-03', '2001-01-01', 'Gauteng'),
        part('2001-01-01', '2002-01-01', 'Transvaal'),
      ])
    ).toBe('Pin saved. 3 polities');
  });

  // PIN-05
  it('says that no boundary is known', () => {
    expect(savedText([part('1850-01-01', '1851-01-01')])).toBe(
      'Pin saved. No boundary known on its date'
    );
    expect(savedText([])).toBe('Pin saved. No boundary known on its date');
  });
});

describe('chainOf', () => {
  const lookup: PolityLookup = { boundaries: [], names: [] };
  const place = { latitude: -26, longitude: 28 };

  it('gives no part over an empty lookup', () => {
    const date = {
      date1: '1950',
      precision: 'year',
      qualifier: undefined,
      validFrom: toDay('1950-01-01'),
      validTo: toDay('1951-01-01'),
    } as unknown as Pin['date'];

    expect(
      chainOf(
        { date },
        { validFrom: toDay('1960-01-01'), validTo: toDay('1960-01-01') },
        place,
        lookup
      )
    ).toEqual([
      {
        rows: [],
        validFrom: toDay('1950-01-01'),
        validTo: toDay('1951-01-01'),
      },
    ]);
  });
});
