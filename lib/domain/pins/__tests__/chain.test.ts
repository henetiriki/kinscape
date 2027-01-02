import { describe, expect, it } from 'vitest';

import type {
  PolityLookup,
  PolityPart,
} from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { Pin } from '@ks/lib/domain/pins/types.ts';

import { UNIT_SQUARE } from '@ks/__tests__/boundary-data.ts';
import { CHAIN_DAYS, polityPart } from '@ks/lib/design/samples.mts';
import {
  BLOEMFONTEIN,
  JOHANNESBURG,
  MASERU,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  chainOf,
  chainOn,
  chainRowsOf,
  oneLineName,
  savedText,
} from '@ks/lib/domain/pins/chain.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

/** The date of a Pin that shows from `from` to the day before `to`. */
const dateOf = (from: string, to: string) =>
  ({
    date1: from.slice(0, 4),
    precision: 'year',
    qualifier: undefined,
    validFrom: toDay(from),
    validTo: toDay(to),
  }) as unknown as Pin['date'];

const row = (name: string) => ({ name, polity: name });
const part = (from: string, to: null | string, ...names: string[]) => ({
  parents: [],
  rows: names.map(row),
  validFrom: toDay(from),
  validTo: to === null ? null : toDay(to),
});

/** The rows of a Pin at Bloemfontein from 1955 to 1965: the Union becomes the Republic. */
const FREE_STATE_1955_TO_1965 = [
  {
    days: '1 January 1955 – 31 December 1965',
    name: 'Orange Free State',
    type: 'Province',
  },
  {
    days: '1 January 1955 – 30 May 1961',
    name: 'Union of South Africa',
    type: 'Country',
  },
  {
    days: '31 May 1961 – 31 December 1965',
    name: 'Republic of South Africa',
    type: 'Country',
  },
];

describe('chainRowsOf', () => {
  // PIN-05
  it('gives names only for one part', () => {
    expect(
      chainRowsOf([part('1950-01-01', '1951-01-01', 'Orange Free State')])
    ).toEqual([{ name: 'Orange Free State' }]);
  });

  // PIN-05, BND-03
  it('gives the rows of one part, then its parents, with their types and no days', () => {
    expect(
      chainRowsOf([
        polityPart(
          '1950-01-01',
          '1951-01-01',
          'Orange Free State',
          'province',
          { name: 'Union of South Africa', type: 'country' }
        ),
      ])
    ).toEqual([
      { name: 'Orange Free State', type: 'Province' },
      { name: 'Union of South Africa', type: 'Country' },
    ]);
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
  it('joins a row and a parent that keep their name and type over neighbouring parts', () => {
    expect(
      chainRowsOf([
        polityPart(
          '1955-01-01',
          '1961-05-31',
          'Orange Free State',
          'province',
          { name: 'Union of South Africa', type: 'country' }
        ),
        polityPart(
          '1961-05-31',
          '1966-01-01',
          'Orange Free State',
          'province',
          { name: 'Republic of South Africa', type: 'country' }
        ),
      ])
    ).toEqual(FREE_STATE_1955_TO_1965);
  });

  // PIN-05
  it('keeps two rows of one name apart if their types differ', () => {
    expect(
      chainRowsOf([
        polityPart('1960-01-01', '1968-09-06', 'Swaziland', 'province', {
          name: 'X',
          type: 'country',
        }),
        polityPart('1968-09-06', '1971-01-01', 'Swaziland', 'country', {
          name: 'X',
          type: 'country',
        }),
      ]).map(({ name, type }) => [name, type])
    ).toEqual([
      ['Swaziland', 'Province'],
      ['Swaziland', 'Country'],
      ['X', 'Country'],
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

  // PIN-05
  it('gives an empty list if each of two parts has no row', () => {
    expect(
      chainRowsOf([
        part('1850-01-01', '1851-01-01'),
        part('1851-01-01', '1852-01-01'),
      ])
    ).toEqual([]);
  });

  // PIN-05
  it('gives each name of a part its own row with the days of the part, for a part with no end', () => {
    expect(
      chainRowsOf([
        part('1990-01-01', '1991-01-01', 'A'),
        part('1991-01-01', null, 'B', 'C'),
      ])
    ).toEqual([
      { days: '1 January 1990 – 31 December 1990', name: 'A' },
      { days: 'From 1 January 1991', name: 'B' },
      { days: 'From 1 January 1991', name: 'C' },
    ]);
  });
});

const AREA = { name: 'Gcaleka', polity: 'gcaleka', type: 'area' } as const;
const COLONY = { name: 'Cape Colony', polity: 'cape', type: 'colony' } as const;
const PROVINCE = {
  name: 'Queen Adelaide Province',
  polity: 'qa',
  type: 'province',
} as const;

describe('chainRowsOf and areas', () => {
  // BND-10 (#1662 plan D4)
  it('gives the rows that are not areas, then the parents, then the areas, for one part', () => {
    expect(
      chainRowsOf([
        {
          parents: [PROVINCE],
          rows: [COLONY, AREA],
          validFrom: toDay('1836-01-01'),
          validTo: toDay('1837-01-01'),
        },
      ])
    ).toEqual([
      { name: 'Cape Colony', type: 'Colony' },
      { name: 'Queen Adelaide Province', type: 'Province' },
      { name: 'Gcaleka', type: 'Approximate area' },
    ]);
  });

  // BND-10 (#1662 plan D4)
  it('gives the areas after the parents for more parts', () => {
    expect(
      chainRowsOf([
        {
          parents: [PROVINCE],
          rows: [AREA, COLONY],
          validFrom: toDay('1836-01-01'),
          validTo: toDay('1837-01-01'),
        },
        part('1837-01-01', '1838-01-01'),
      ]).map(({ name }) => name)
    ).toEqual([
      'Cape Colony',
      'No boundary known',
      'Queen Adelaide Province',
      'Gcaleka',
    ]);
  });
});

describe('savedText and areas', () => {
  // BND-10 (#1662 plan D4)
  it('marks the area of one part with one row', () => {
    expect(
      savedText([
        {
          parents: [],
          rows: [AREA],
          validFrom: toDay('1836-01-01'),
          validTo: toDay('1837-01-01'),
        },
      ])
    ).toBe('Pin saved. Gcaleka, approximate area');
  });

  // BND-10 (#1662 plan D5)
  it('marks the area of a Pin with more parts', () => {
    expect(
      savedText([
        part('1835-01-01', '1836-01-01'),
        {
          parents: [],
          rows: [AREA],
          validFrom: toDay('1836-01-01'),
          validTo: toDay('1837-01-01'),
        },
      ])
    ).toBe('Pin saved. Gcaleka, approximate area');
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
  it('names the row and its parents for one part with one row', () => {
    expect(
      savedText([
        polityPart(
          '1950-01-01',
          '1951-01-01',
          'Orange Free State',
          'province',
          { name: 'Union of South Africa', type: 'country' }
        ),
      ])
    ).toBe('Pin saved. Orange Free State, Union of South Africa');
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
  it('counts the rows, not the parents, for one part with two rows', () => {
    expect(savedText([part('1990-01-01', '1991-01-01', 'A', 'B')])).toBe(
      'Pin saved. 2 polities'
    );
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
  const lookup: PolityLookup = {
    boundaries: [],
    names: [],
    parents: [],
    types: [],
  };
  const place = { latitude: -26, longitude: 28 };

  // PIN-05
  it('uses the date of a Pin whose span is empty (D1)', () => {
    expect(
      chainOf(
        { date: dateOf('1950-01-01', '1951-01-01') },
        { validFrom: toDay('1960-01-01'), validTo: toDay('1960-01-01') },
        place,
        lookup
      )
    ).toEqual([
      {
        parents: [],
        rows: [],
        validFrom: toDay('1950-01-01'),
        validTo: toDay('1951-01-01'),
      },
    ]);
  });

  // PIN-05
  it('uses a span with no end, not the date of the Pin', () => {
    expect(
      chainOf(
        { date: dateOf('1950-01-01', '1951-01-01') },
        { validFrom: toDay('1960-01-01'), validTo: null },
        place,
        lookup
      )
    ).toEqual([
      {
        parents: [],
        rows: [],
        validFrom: toDay('1960-01-01'),
        validTo: null,
      },
    ]);
  });
});

describe('the chain on the data of main', () => {
  const DATA = loadAppData();
  const MBABANE = { latitude: -26.3167, longitude: 31.1333 };

  /** The chain of a Pin that shows from `from` to the day before `to`. */
  const over = (place: typeof JOHANNESBURG, from: string, to: string) =>
    chainOf(
      { date: dateOf(from, to) },
      { validFrom: toDay(from), validTo: toDay(to) },
      place,
      DATA
    );

  // PIN-05, BND-03
  it('names the district, the Orange Free State and the Union for a Pin at Bloemfontein dated 1950', () => {
    const parts = over(BLOEMFONTEIN, '1950-01-01', '1951-01-01');

    expect(chainRowsOf(parts)).toEqual([
      { name: 'Bloemfontein', type: 'District' },
      { name: 'Orange Free State', type: 'Province' },
      { name: 'Union of South Africa', type: 'Country' },
    ]);
    expect(savedText(parts)).toBe(
      'Pin saved. Bloemfontein, Orange Free State, Union of South Africa'
    );
  });

  // BND-04, PIN-05
  it('gives five rows for a residence at Bloemfontein from 1899 to 1905, and the toast of its claims', () => {
    const parts = over(BLOEMFONTEIN, '1899-01-01', '1906-01-01');

    expect(
      chainRowsOf(parts).map(row => [row.name, row.type, row.days])
    ).toEqual([
      ['Bloemfontein', 'District', '1 January 1899 – 31 December 1905'],
      ['Orange Free State', 'Republic', '1 January 1899 – 23 May 1900'],
      [
        'Orange Free State',
        'Republic · contested claim',
        '24 May 1900 – 30 May 1902',
      ],
      [
        'Orange River Colony',
        'Colony · contested claim',
        '24 May 1900 – 30 May 1902',
      ],
      ['Orange River Colony', 'Colony', '31 May 1902 – 31 December 1905'],
    ]);
    expect(savedText(parts)).toBe('Pin saved. 2 polities');
  });

  // BND-04, PIN-05
  it('gives two rows with no days, and a toast with both names, for a birth at Pretoria dated 1901-06-01', () => {
    const parts = over(
      { latitude: -25.7479, longitude: 28.2293 },
      '1901-06-01',
      '1901-06-02'
    );

    expect(
      chainRowsOf(parts).map(row => [row.name, row.type, row.days])
    ).toEqual([
      ['South African Republic', 'Republic · contested claim', undefined],
      ['Transvaal Colony', 'Colony · contested claim', undefined],
    ]);
    expect(savedText(parts)).toBe(
      'Pin saved. South African Republic / Transvaal Colony'
    );
  });

  // BND-04, PIN-05
  it('gives two claims and the Swazi area, and the toast "3 polities", for a birth at Barberton dated 1901-06-01', () => {
    const parts = over(
      { latitude: -25.7886, longitude: 31.0517 },
      '1901-06-01',
      '1901-06-02'
    );

    expect(chainRowsOf(parts).map(row => [row.name, row.type])).toEqual([
      ['Lydenburg', 'District'],
      ['South African Republic', 'Republic · contested claim'],
      ['Transvaal Colony', 'Colony · contested claim'],
      ['Swazi', 'Approximate area'],
    ]);
    expect(savedText(parts)).toBe('Pin saved. 3 polities');
  });

  // PIN-05
  it('names the Republic for a Pin at Bloemfontein dated 1970', () => {
    expect(
      chainRowsOf(over(BLOEMFONTEIN, '1970-01-01', '1971-01-01')).map(
        ({ name }) => name
      )
    ).toEqual([
      'Bloemfontein',
      'Orange Free State',
      'Republic of South Africa',
    ]);
  });

  // PIN-05
  it('names the Free State for a Pin at Bloemfontein dated 2000', () => {
    expect(
      chainRowsOf(over(BLOEMFONTEIN, '2000-01-01', '2001-01-01')).map(
        ({ name }) => name
      )
    ).toEqual(['Bloemfontein', 'Free State', 'Republic of South Africa']);
  });

  // BND-03
  it('gives Basutoland as a Colony and no other row for a Pin at Maseru dated 1950', () => {
    const parts = over(MASERU, '1950-01-01', '1951-01-01');

    expect(chainRowsOf(parts)).toEqual([
      { name: 'Basutoland', type: 'Colony' },
    ]);
    expect(savedText(parts)).toBe('Pin saved. Basutoland');
  });

  // PIN-05
  it('gives four rows for a Pin at Johannesburg from 1990 to 2000', () => {
    const parts = over(JOHANNESBURG, '1990-01-01', '2001-01-01');

    expect(chainRowsOf(parts)).toEqual(CHAIN_DAYS);
    expect(savedText(parts)).toBe('Pin saved. 3 polities');
  });

  // PIN-05
  it('gives three rows for a Pin at Bloemfontein from 1955 to 1965', () => {
    const parts = over(BLOEMFONTEIN, '1955-01-01', '1966-01-01');

    expect(chainRowsOf(parts)).toEqual([
      {
        days: '1 January 1955 – 31 December 1965',
        name: 'Bloemfontein',
        type: 'District',
      },
      ...FREE_STATE_1955_TO_1965,
    ]);
    expect(savedText(parts)).toBe('Pin saved. Orange Free State');
  });

  // PIN-05
  it('gives Swaziland twice for a Pin at Mbabane from 1960 to 1970', () => {
    expect(chainRowsOf(over(MBABANE, '1960-01-01', '1971-01-01'))).toEqual([
      {
        days: '1 January 1960 – 5 September 1968',
        name: 'Swaziland',
        type: 'Protectorate',
      },
      {
        days: '6 September 1968 – 31 December 1970',
        name: 'Swaziland',
        type: 'Country',
      },
    ]);
  });

  // PIN-05
  it('counts four Polities in the toast for a Pin at Johannesburg from 1900 to 1920', () => {
    expect(savedText(over(JOHANNESBURG, '1900-01-01', '1921-01-01'))).toBe(
      'Pin saved. 4 polities'
    );
  });

  // PIN-05
  it('gives a Pin at Johannesburg from 1900 to 1920 the republic, The Transvaal, the colony, Transvaal and the Union, with no gap', () => {
    expect(chainRowsOf(over(JOHANNESBURG, '1900-01-01', '1921-01-01'))).toEqual(
      [
        {
          days: '1 January 1900 – 31 August 1900',
          name: 'South African Republic',
          type: 'Republic',
        },
        {
          contested: true,
          days: '1 September 1900 – 30 May 1902',
          name: 'South African Republic',
          type: 'Republic · contested claim',
        },
        {
          contested: true,
          days: '1 September 1900 – 24 October 1900',
          name: 'The Transvaal',
          type: 'Colony · contested claim',
        },
        {
          contested: true,
          days: '25 October 1900 – 30 May 1902',
          name: 'Transvaal Colony',
          type: 'Colony · contested claim',
        },
        {
          days: '31 May 1902 – 30 May 1910',
          name: 'Transvaal Colony',
          type: 'Colony',
        },
        {
          days: '31 May 1910 – 31 December 1920',
          name: 'Transvaal',
          type: 'Province',
        },
        {
          days: '31 May 1910 – 31 December 1920',
          name: 'Union of South Africa',
          type: 'Country',
        },
      ]
    );
  });

  // PIN-05
  it('says that no boundary is known for a Pin at Johannesburg dated 1820', () => {
    const parts = over(JOHANNESBURG, '1820-01-01', '1821-01-01');

    expect(chainRowsOf(parts)).toEqual([]);
    expect(savedText(parts)).toBe('Pin saved. No boundary known on its date');
  });

  // PIN-05
  it('names Transvaal for a Pin dated 1950 of a Person born in 1960 (D1)', () => {
    const parts = chainOf(
      { date: dateOf('1950-01-01', '1951-01-01') },
      { validFrom: toDay('1960-01-01'), validTo: toDay('1960-01-01') },
      JOHANNESBURG,
      DATA
    );

    expect(savedText(parts)).toBe(
      'Pin saved. Transvaal, Union of South Africa'
    );
  });
});

describe('chainOn', () => {
  const DATA = loadAppData();
  const SEA = { latitude: -40, longitude: 10 };

  // MAP-07, BND-03
  it('gives the district, the province and the country of Bloemfontein in 1950', () => {
    expect(chainOn(BLOEMFONTEIN, toDay('1950-06-01'), DATA)).toEqual([
      { name: 'Bloemfontein', type: 'District' },
      { name: 'Orange Free State', type: 'Province' },
      { name: 'Union of South Africa', type: 'Country' },
    ]);
  });

  // MAP-07
  it('gives the rows of a Pin popup at the same point and day', () => {
    const day = toDay('1950-06-01');

    expect(chainOn(BLOEMFONTEIN, day, DATA)).toEqual(
      chainRowsOf(
        chainOf(
          { date: dateOf('1950-01-01', '1951-01-01') },
          { validFrom: toDay('1950-01-01'), validTo: toDay('1951-01-01') },
          BLOEMFONTEIN,
          DATA
        )
      )
    );
  });

  // BND-03
  it('gives Basutoland as a Colony and no other row at Maseru in 1950', () => {
    expect(chainOn(MASERU, toDay('1950-06-01'), DATA)).toEqual([
      { name: 'Basutoland', type: 'Colony' },
    ]);
  });

  // MAP-07
  it('changes the country on 31 May 1961', () => {
    expect(
      chainOn(BLOEMFONTEIN, toDay('1961-05-30'), DATA).map(({ name }) => name)
    ).toEqual(['Bloemfontein', 'Orange Free State', 'Union of South Africa']);
    expect(
      chainOn(BLOEMFONTEIN, toDay('1961-05-31'), DATA).map(({ name }) => name)
    ).toEqual([
      'Bloemfontein',
      'Orange Free State',
      'Republic of South Africa',
    ]);
  });

  // MAP-07
  it('gives no row at sea', () => {
    expect(chainOn(SEA, toDay('1950-06-01'), DATA)).toEqual([]);
  });

  // BND-10
  it('gives the colony first, and "Approximate area" for the area, at a point that both hold', () => {
    const forever = { validFrom: toDay('1800-01-01'), validTo: null };
    const lookup: PolityLookup = {
      boundaries: ['area', 'cape'].map(polity => ({
        geometry: UNIT_SQUARE,
        polity,
        ...forever,
      })),
      names: [
        { name: 'Gcaleka', polity: 'area', ...forever },
        { name: 'Cape Colony', polity: 'cape', ...forever },
      ],
      parents: [],
      types: [
        { polity: 'area', type: 'area', ...forever },
        { polity: 'cape', type: 'colony', ...forever },
      ],
    };

    expect(
      chainOn({ latitude: 0.5, longitude: 0.5 }, toDay('1836-01-01'), lookup)
    ).toEqual([
      { name: 'Cape Colony', type: 'Colony' },
      { name: 'Gcaleka', type: 'Approximate area' },
    ]);
  });
});

describe('contested claims', () => {
  const claim = (name: string, contested = true) => ({
    ...row(name),
    ...(contested && { contested: true as const }),
    type: 'country' as const,
  });
  const claimPart = (from: string, to: null | string, ...names: string[]) => ({
    parents: [],
    rows: names.map(name => claim(name)),
    validFrom: toDay(from),
    validTo: to === null ? null : toDay(to),
  });

  // BND-04
  it('marks each contested row of one part, in the type text', () => {
    expect(
      chainRowsOf([claimPart('1901-06-01', '1901-06-02', 'Republic', 'Colony')])
    ).toEqual([
      { contested: true, name: 'Republic', type: 'Country · contested claim' },
      { contested: true, name: 'Colony', type: 'Country · contested claim' },
    ]);
  });

  // BND-04
  it('marks a row with no type as a contested claim', () => {
    expect(
      chainRowsOf([
        {
          parents: [],
          rows: [{ contested: true, name: 'A', polity: 'a' }],
          validFrom: toDay('1901-06-01'),
          validTo: toDay('1901-06-02'),
        },
      ])
    ).toEqual([{ contested: true, name: 'A', type: 'contested claim' }]);
  });

  // PIN-05
  it('splits a run where the claim ends, though name and type stay', () => {
    expect(
      chainRowsOf([
        claimPart('1900-05-24', '1902-05-31', 'Republic'),
        {
          ...claimPart('1902-05-31', null, 'Republic'),
          rows: [claim('Republic', false)],
        },
      ])
    ).toEqual([
      {
        contested: true,
        days: '24 May 1900 – 30 May 1902',
        name: 'Republic',
        type: 'Country · contested claim',
      },
      { days: 'From 31 May 1902', name: 'Republic', type: 'Country' },
    ]);
  });

  // PIN-05
  it('joins both names with a slash in one line, for two contested rows', () => {
    expect(
      oneLineName(claimPart('1901-06-01', null, 'Republic', 'Colony').rows)
    ).toBe('Republic / Colony');
  });

  // MAP-07
  it('gives the first name only for one contested row or none', () => {
    expect(oneLineName([claim('A'), claim('B', false)])).toBe('A');
    expect(oneLineName([claim('B', false), claim('C', false)])).toBe('B');
    expect(oneLineName([])).toBeUndefined();
  });

  // PIN-05
  it('names both claims in the toast of one part, then its parents', () => {
    expect(savedText([claimPart('1901-06-01', '1901-06-02', 'A', 'B')])).toBe(
      'Pin saved. A / B'
    );
    expect(
      savedText([
        {
          ...claimPart('1901-06-01', '1901-06-02', 'A', 'B'),
          parents: [{ name: 'Union', polity: 'union' }],
        },
      ])
    ).toBe('Pin saved. A / B, Union');
  });

  // PIN-05
  it('counts the names of two claims and an area, as before', () => {
    expect(
      savedText([
        {
          ...claimPart('1901-06-01', '1901-06-02', 'A', 'B'),
          rows: [
            ...claimPart('1901-06-01', '1901-06-02', 'A', 'B').rows,
            { name: 'Swazi', polity: 'swazi', type: 'area' as const },
          ],
        },
      ])
    ).toBe('Pin saved. 3 polities');
  });

  // PIN-05
  it('counts the names of a chain with more parts, as before', () => {
    expect(
      savedText([
        claimPart('1901-06-01', '1901-06-02', 'A', 'B'),
        claimPart('1901-06-02', null, 'A', 'B'),
      ])
    ).toBe('Pin saved. 2 polities');
  });
});

describe('a district in the texts', () => {
  const DISTRICT = {
    name: 'Graaff-Reinet',
    polity: 'gr',
    type: 'district',
  } as const;
  const CLAIM_A = {
    contested: true,
    name: 'Orange Free State',
    polity: 'ofs',
    type: 'republic',
  } as const;
  const CLAIM_B = {
    contested: true,
    name: 'Orange River Colony',
    polity: 'orc',
    type: 'colony',
  } as const;
  const OTHER_DISTRICT = {
    name: 'Albany',
    polity: 'al',
    type: 'district',
  } as const;
  const at = (
    from: string,
    to: null | string,
    rows: PolityPart['rows'],
    parents: PolityPart['parents'] = []
  ): PolityPart => ({
    parents,
    rows,
    validFrom: toDay(from),
    validTo: to === null ? null : toDay(to),
  });

  // MAP-07
  it('gives the district first, with "District", and the colony second', () => {
    expect(
      chainRowsOf([at('1850-01-01', '1850-01-02', [COLONY, DISTRICT])])
    ).toEqual([
      { name: 'Graaff-Reinet', type: 'District' },
      { name: 'Cape Colony', type: 'Colony' },
    ]);
  });

  // PIN-05
  it('gives the districts, then the colonies, for a span that starts before the district', () => {
    expect(
      chainRowsOf([
        at('1840-01-01', '1850-01-01', [COLONY]),
        at('1850-01-01', '1860-01-01', [COLONY, DISTRICT]),
        at('1860-01-01', '1870-01-01', [CLAIM_A, DISTRICT]),
      ]).map(({ days, name }) => [name, days])
    ).toEqual([
      ['Graaff-Reinet', '1 January 1850 – 31 December 1869'],
      ['Cape Colony', '1 January 1840 – 31 December 1859'],
      ['Orange Free State', '1 January 1860 – 31 December 1869'],
    ]);
  });

  // PIN-05
  it('keeps "No boundary known" in the colony group', () => {
    expect(
      chainRowsOf([
        at('1840-01-01', '1850-01-01', []),
        at('1850-01-01', '1860-01-01', [COLONY, DISTRICT]),
      ]).map(({ name }) => name)
    ).toEqual(['Graaff-Reinet', 'No boundary known', 'Cape Colony']);
  });

  // BND-03
  it('gives a district that moves to another colony as one row', () => {
    const rows = chainRowsOf([
      at('1850-01-01', '1860-01-01', [COLONY, DISTRICT]),
      at('1860-01-01', '1870-01-01', [CLAIM_A, DISTRICT]),
    ]);

    expect(rows.filter(({ name }) => name === 'Graaff-Reinet')).toHaveLength(1);
  });

  // BND-03
  it('gives the district, then its parents, in 1920', () => {
    expect(
      chainRowsOf([
        at(
          '1920-01-01',
          '1920-01-02',
          [DISTRICT],
          [
            { name: 'Cape Province', polity: 'cp', type: 'province' },
            { name: 'Union of South Africa', polity: 'u', type: 'country' },
          ]
        ),
      ]).map(({ name }) => name)
    ).toEqual(['Graaff-Reinet', 'Cape Province', 'Union of South Africa']);
  });

  // MAP-07
  it('reads the district, then the colony, in one line', () => {
    expect(oneLineName([DISTRICT, COLONY])).toBe('Graaff-Reinet, Cape Colony');
  });

  // MAP-07
  it('reads the district, then both claims, in one line', () => {
    expect(oneLineName([DISTRICT, CLAIM_A, CLAIM_B])).toBe(
      'Graaff-Reinet, Orange Free State / Orange River Colony'
    );
  });

  // MAP-07
  it('reads only the district in one line if it has no colony', () => {
    expect(oneLineName([DISTRICT])).toBe('Graaff-Reinet');
  });

  // MAP-07
  it('names the district and the colony in the toast of one part', () => {
    expect(
      savedText([at('1850-01-01', '1850-01-02', [DISTRICT, COLONY])])
    ).toBe('Pin saved. Graaff-Reinet, Cape Colony');
  });

  // MAP-07
  it('names the district, then both claims, in the toast of one part', () => {
    expect(
      savedText([at('1850-01-01', '1850-01-02', [DISTRICT, CLAIM_A, CLAIM_B])])
    ).toBe('Pin saved. Graaff-Reinet, Orange Free State / Orange River Colony');
  });

  // MAP-07
  it('names two contested districts with " / " in the toast of one part', () => {
    expect(
      savedText([
        at(
          '1850-01-01',
          '1850-01-02',
          [DISTRICT, OTHER_DISTRICT].map(row => ({ ...row, contested: true }))
        ),
      ])
    ).toBe('Pin saved. Graaff-Reinet / Albany');
  });

  // MAP-07
  it('counts a colony and an area, not the district, in the toast of one part', () => {
    expect(
      savedText([at('1850-01-01', '1850-01-02', [DISTRICT, COLONY, AREA])])
    ).toBe('Pin saved. 2 polities');
  });

  // MAP-07
  it('names a district with no other row in the toast, with its parents', () => {
    expect(
      savedText([
        at(
          '1850-01-01',
          '1850-01-02',
          [DISTRICT],
          [{ name: 'Cape Colony', polity: 'cape', type: 'colony' }]
        ),
      ])
    ).toBe('Pin saved. Graaff-Reinet, Cape Colony');
  });

  // PIN-05
  it('does not count the district in the toast of more parts', () => {
    expect(
      savedText([
        at('1840-01-01', '1850-01-01', [COLONY]),
        at('1850-01-01', '1860-01-01', [CLAIM_A, DISTRICT]),
      ])
    ).toBe('Pin saved. 2 polities');
  });

  // PIN-05
  it('names the colony if only the district changes', () => {
    expect(
      savedText([
        at('1850-01-01', '1860-01-01', [COLONY, DISTRICT]),
        at('1860-01-01', '1870-01-01', [COLONY, OTHER_DISTRICT]),
      ])
    ).toBe('Pin saved. Cape Colony');
  });

  // PIN-05
  it('counts the districts if no part has another row', () => {
    expect(
      savedText([
        at('1850-01-01', '1860-01-01', [DISTRICT]),
        at('1860-01-01', '1870-01-01', [OTHER_DISTRICT]),
      ])
    ).toBe('Pin saved. 2 polities');
  });
});
