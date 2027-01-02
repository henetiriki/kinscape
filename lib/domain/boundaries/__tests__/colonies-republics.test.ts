import { area } from '@turf/area';
import { featureCollection, multiPolygon, polygon } from '@turf/helpers';
import { intersect } from '@turf/intersect';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configOf,
  configShapesOf,
  DATA,
  heldShapeOn,
  holds,
  noteOf,
  shapesOfAny,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BETHULIE,
  BLOEMFONTEIN,
  BUTTERWORTH,
  COFIMVABA,
  DOUGLAS,
  KENTANI,
  KIMBERLEY,
  KOKSTAD,
  MAHIKENG,
  MOUNT_AYLIFF,
  MTHATHA,
  MZIMKULU_LOWER,
  MZIMKULU_MIDDLE,
  PHALABORWA,
  PIETERMARITZBURG,
  POLOKWANE,
  PRETORIA,
  SCHWEIZER_RENEKE,
  SUTHERLAND,
  UPPER_ZAK,
  VAAL_BEND_FREE_STATE_EAST,
  VAAL_BEND_FREE_STATE_NORTH,
  VAAL_BEND_REPUBLIC_MIDDLE,
  VAAL_BEND_REPUBLIC_SOUTH,
  VAAL_CORNER,
  VOLKSRUST,
  VRYBURG,
  ZASTRON,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { asDay, fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { politiesAt } from '@ks/lib/domain/boundaries/polities-at.mts';

/** The rows at a place on a date. An area or a district is a Polity too (BND-10). */
const rowsAt = (place: Point, date: string) =>
  politiesAt(place, toDay(date), DATA);

/** The rows of the Polities of level `polity` at a place on a date (#1876 plan D13). */
const polityRowsAt = (place: Point, date: string) =>
  rowsAt(place, date).filter(
    ({ type }) => type !== 'area' && type !== 'district'
  );

const polityIdsAt = (place: Point, date: string) =>
  polityRowsAt(place, date).map(({ polity }) => polity);

describe('the Cape and British Kaffraria', () => {
  // BND-01
  it.each([
    ['1753-12-31', SUTHERLAND, false],
    ['1754-01-01', SUTHERLAND, true],
    ['1764-05-31', UPPER_ZAK, false],
    ['1764-06-01', UPPER_ZAK, true],
  ])('holds the place of %s: %s', (date, place, held) => {
    expect(holds('cape-colony', place, date)).toBe(held);
  });

  // BND-01
  it('gives the steps of 1754 and 1764 their precision and kind', () => {
    expect(configOf('cape-colony', '1754-01-01')).toMatchObject({
      confidence: 'low',
      precision: 'year',
      startKind: 'record',
    });
    expect(configOf('cape-colony', '1764-06-01')).toMatchObject({
      confidence: 'low',
      precision: 'month',
      startKind: 'record',
    });
  });

  // BND-01
  it('names the places of 1761, 1770 and 1775 in the notes of 1745 and 1770', () => {
    expect(noteOf('cape-colony', '1745-08-31')).toMatch(
      /Elephant river.*June 1761 \(p\. 47\)/
    );
    expect(noteOf('cape-colony', '1770-02-13')).toMatch(
      /May 1770 \(p\. 56\).*1775.*Kamiesberg.*Sneeuwberg.*\(p\. 97\)/
    );
  });

  // BND-01
  it.each([
    ['cape-colony', '1848-01-14', 'high', 'event'],
    ['british-kaffraria', '1848-01-14', 'high', 'event'],
    ['cape-colony', '1835-05-10', 'low', 'inferred'],
    ['cape-colony', '1850-07-31', 'low', 'inferred'],
    ['cape-colony', '1854-03-07', 'low', 'inferred'],
    ['british-kaffraria', '1854-03-07', 'low', 'inferred'],
  ])(
    'gives %s on %s the confidence %s and the start kind %s',
    (polity, date, confidence, startKind) => {
      expect(heldShapeOn(polity, date)).toMatchObject({
        confidence,
        startKind,
      });
    }
  );
});

describe('the republics and the treaties', () => {
  // BND-01
  it.each([
    [
      'Bloemfontein',
      '1854-03-10',
      '1854-03-11',
      BLOEMFONTEIN,
      ['orange-river-sovereignty'],
      ['orange-free-state-republic'],
    ],
    [
      'Polokwane',
      '1857-12-31',
      '1858-01-01',
      POLOKWANE,
      ['zoutpansberg'],
      ['south-african-republic'],
    ],
    [
      'Zastron',
      '1858-10-14',
      '1858-10-15',
      ZASTRON,
      ['orange-free-state-republic'],
      [],
    ],
    [
      'Bethulie',
      '1860-02-12',
      '1860-02-13',
      BETHULIE,
      [],
      ['orange-free-state-republic'],
    ],
    [
      'Volksrust',
      '1860-04-03',
      '1860-04-04',
      VOLKSRUST,
      ['orange-free-state-republic'],
      ['south-african-republic'],
    ],
    [
      'Phalaborwa',
      '1871-07-09',
      '1871-07-10',
      PHALABORWA,
      [],
      ['south-african-republic'],
    ],
    [
      'Schweizer-Reneke, the Keate line',
      '1871-10-16',
      '1871-10-17',
      SCHWEIZER_RENEKE,
      ['south-african-republic'],
      [],
    ],
    [
      'Schweizer-Reneke, the Pretoria convention',
      '1881-08-07',
      '1881-08-08',
      SCHWEIZER_RENEKE,
      [],
      ['south-african-republic'],
    ],
    ['Douglas', '1871-10-26', '1871-10-27', DOUGLAS, [], ['griqualand-west']],
    [
      'Kimberley',
      '1871-11-03',
      '1871-11-04',
      KIMBERLEY,
      ['orange-free-state-republic'],
      ['griqualand-west'],
    ],
  ])('moves %s from %s to %s', (_name, before, day, place, was, is) => {
    expect(polityIdsAt(place, before)).toEqual(was);
    expect(polityIdsAt(place, day)).toEqual(is);
  });

  // BND-01
  it('gives Schweizer-Reneke no district while the Keate line holds', () => {
    for (const date of ['1871-10-17', '1881-08-07']) {
      expect(
        rowsAt(SCHWEIZER_RENEKE, date).filter(({ type }) => type === 'district')
      ).toEqual([]);
    }
  });

  // BND-01
  it.each([
    [VAAL_BEND_REPUBLIC_MIDDLE, 'the Transvaal'],
    [VAAL_BEND_REPUBLIC_SOUTH, 'the Transvaal'],
    [VAAL_BEND_FREE_STATE_NORTH, 'the Free State'],
    [VAAL_BEND_FREE_STATE_EAST, 'the Free State'],
  ])(
    'puts the bend of the Vaal in one Polity only, in %s, while the Keate line holds',
    (place, side) => {
      const north = {
        '1871-10-17': 'south-african-republic',
        '1877-04-12': 'british-transvaal',
        '1880-12-15': 'british-transvaal',
      };

      for (const [date, polity] of Object.entries(north)) {
        expect(polityIdsAt(place, date)).toEqual([
          side === 'the Transvaal' ? polity : 'orange-free-state-republic',
        ]);
      }
    }
  );

  // BND-01
  it('starts no shape of the South African Republic or of the Free State on 1870-02-19', () => {
    expect(
      shapesOfAny(['south-african-republic', 'orange-free-state-republic'])
        .map(({ validFrom }) => fromDay(validFrom))
        .filter(date => date === '1870-02-19')
    ).toEqual([]);
  });

  // BND-01, BND-04
  it('gives Natalia and Natal a contested claim from 1843-05-12 to 1843-08-07', () => {
    for (const date of ['1843-05-12', '1843-08-07']) {
      expect(
        rowsAt(PIETERMARITZBURG, date)
          .filter(({ type }) => type !== 'district')
          .map(({ contested, polity }) => [polity, contested])
      ).toEqual([
        ['natalia', true],
        ['colony-of-natal', true],
      ]);
    }
    expect(
      rowsAt(PIETERMARITZBURG, '1843-08-08')
        .filter(({ type }) => type !== 'district')
        .map(({ contested, polity }) => [polity, contested])
    ).toEqual([['colony-of-natal', undefined]]);
  });

  // BND-01, BND-04
  it.each([
    ['1880-12-15', [['british-transvaal', undefined]]],
    [
      '1880-12-16',
      [
        ['south-african-republic', true],
        ['british-transvaal', true],
      ],
    ],
    [
      '1881-08-07',
      [
        ['south-african-republic', true],
        ['british-transvaal', true],
      ],
    ],
    ['1881-08-08', [['south-african-republic', undefined]]],
  ])('gives Pretoria on %s the rows %j', (date, rows) => {
    expect(
      rowsAt(PRETORIA, date)
        .filter(({ type }) => type !== 'district')
        .map(({ contested, polity }) => [polity, contested])
    ).toEqual(rows);
  });

  // BND-01
  it.each([
    ['orange-free-state-republic', '1854-03-11', 'day', 'event'],
    ['orange-river-sovereignty', '1848-02-03', 'day', 'event'],
    ['south-african-republic', '1858-01-01', 'month', 'record'],
    ['orange-free-state-republic', '1858-10-15', 'day', 'event'],
    ['orange-free-state-republic', '1860-02-13', 'day', 'event'],
    ['orange-free-state-republic', '1860-04-04', 'day', 'record'],
    ['south-african-republic', '1871-07-10', 'day', 'event'],
    ['south-african-republic', '1871-10-17', 'day', 'event'],
    ['orange-free-state-republic', '1871-11-04', 'day', 'event'],
    ['griqualand-west', '1871-10-27', 'day', 'event'],
    ['griqualand-west', '1871-11-04', 'day', 'event'],
    ['natalia', '1843-05-12', 'day', 'event'],
    ['british-transvaal', '1880-12-16', 'day', 'event'],
  ])(
    'draws the shape of %s from %s with %s and the start kind %s',
    (polity, from, precision, startKind) => {
      expect(configOf(polity, from)).toMatchObject({ precision, startKind });
      expect(configShapesOf([polity]).map(shape => shape.from)).toContain(from);
    }
  );
});

const namesOfPolitiesAt = (place: Point, date: string) =>
  polityRowsAt(place, date).map(({ name }) => name);

describe('Bechuanaland, the Transkei and the names', () => {
  // BND-01
  it.each([
    [MAHIKENG, '1885-03-22', []],
    [MAHIKENG, '1885-03-23', ['Bechuanaland']],
    [MAHIKENG, '1885-09-29', ['Bechuanaland']],
    [MAHIKENG, '1885-09-30', ['British Bechuanaland']],
    [VRYBURG, '1885-09-29', ['Stellaland']],
    [VRYBURG, '1885-09-30', ['British Bechuanaland']],
    [BUTTERWORTH, '1874-12-31', []],
    [BUTTERWORTH, '1875-01-01', ['Transkeian Territories']],
    [MTHATHA, '1875-12-09', []],
    [MTHATHA, '1875-12-10', ['Transkeian Territories']],
    [KENTANI, '1878-08-31', []],
    [KENTANI, '1878-09-01', ['Transkeian Territories']],
    [COFIMVABA, '1878-11-30', []],
    [COFIMVABA, '1878-12-01', ['Transkeian Territories']],
    [KOKSTAD, '1878-12-24', ['Nomansland']],
    [KOKSTAD, '1878-12-25', ['Griqualand East']],
    [PRETORIA, '1881-08-08', ['Transvaal State']],
    [PRETORIA, '1884-08-07', ['Transvaal State']],
    [PRETORIA, '1884-08-08', ['South African Republic']],
    [PRETORIA, '1900-09-01', ['South African Republic', 'The Transvaal']],
    [PRETORIA, '1900-10-24', ['South African Republic', 'The Transvaal']],
    [PRETORIA, '1900-10-25', ['South African Republic', 'Transvaal Colony']],
  ])('names the Polities at %j on %s: %j', (place, date, names) => {
    expect(namesOfPolitiesAt(place, date).toSorted()).toEqual(names.toSorted());
  });

  // BND-01
  it('gives the Cape the land of Mount Ayliff on 1886-10-25', () => {
    expect(polityIdsAt(MOUNT_AYLIFF, '1886-10-25')).toEqual(['cape-colony']);
  });

  // BND-01
  it('types the land of 1885-03-23 as a protectorate', () => {
    expect(
      rowsAt(MAHIKENG, '1885-03-23')
        .filter(({ type }) => type !== 'area')
        .map(({ name, type }) => [name, type])
    ).toEqual([['Bechuanaland', 'protectorate']]);
  });

  // BND-01
  it.each([
    ['transkeian-territories', '1875-01-01', 'year', 'record'],
    ['transkeian-territories', '1875-12-10', 'day', 'event'],
    ['transkeian-territories', '1878-09-01', 'month', 'event'],
    ['transkeian-territories', '1878-12-01', 'month', 'record'],
    ['british-bechuanaland', '1885-03-23', 'day', 'event'],
  ])(
    'draws the shape of %s from %s with %s and the start kind %s',
    (polity, from, precision, startKind) => {
      expect(configOf(polity, from)).toMatchObject({
        confidence: 'low',
        precision,
        startKind,
      });
    }
  );

  // BND-01
  it('cites the page of the act in the notes that the List corrects', () => {
    expect(noteOf('griqualand-east', '1879-10-01')).toContain('pp. 42 and 170');
    expect(noteOf('british-bechuanaland', '1885-09-30')).toContain(
      'vol. 2, p. 172'
    );
  });

  // BND-01
  it('gives the protectorate the land of the colony, less Stellaland', () => {
    expect(holds('british-bechuanaland', MAHIKENG, '1885-03-23')).toBe(true);
    expect(holds('british-bechuanaland', VRYBURG, '1885-03-23')).toBe(false);
    expect(holds('british-bechuanaland', VRYBURG, '1885-09-30')).toBe(true);
  });
});

describe('the kinds of the Polities', () => {
  // BND-01
  it('gives no shape of level polity the start kind or the end kind unknown', () => {
    const { features } = JSON.parse(
      readFileSync('data/boundaries/1652.geojson', 'utf8')
    ) as {
      features: {
        properties: {
          endKind: null | string;
          level: string;
          polity: string;
          startKind: string;
          validFrom: number;
        };
      }[];
    };
    const polities = features.filter(
      ({ properties }) => properties.level === 'polity'
    );

    expect(polities.length).toBeGreaterThan(100);
    for (const { properties } of polities) {
      const label = `${properties.polity} ${properties.validFrom}`;

      expect(properties.startKind, label).not.toBe('unknown');
      expect(properties.endKind, label).not.toBe('unknown');
    }
  });

  // BND-01
  it.each([
    ['lydenburg', '1858-05-08', 'event'],
    ['zululand', '1895-04-23', 'event'],
    ['transvaal-colony', '1900-09-01', 'event'],
    ['south-african-republic', '1888-07-02', 'event'],
    ['south-african-republic', '1900-09-01', 'event'],
  ])('gives %s from %s the start kind %s', (polity, from, kind) => {
    expect(configOf(polity, from).startKind).toBe(kind);
  });

  // BND-01
  it.each(['utrecht', 'nieuwe-republiek', 'walvis-bay'])(
    'gives %s the end kind event',
    polity => {
      const config = JSON.parse(
        readFileSync(`data/shapes/${polity}.json`, 'utf8')
      ) as { endKind: string };

      expect(config.endKind).toBe('event');
    }
  );
});

/** The pairs of a colony and the province of another colony, where the Spec moves the border (#1876 plan D16). */
const STRIPS = [
  ['cape-colony', 'transvaal', 'the Vaal corner'],
  ['cape-colony', 'natal', 'the Mzimkulu'],
  ['colony-of-natal', 'cape-of-good-hope', 'the Mzimkulu'],
] as const;

/** The area in km² of each piece that two shapes share. */
const sharedPiecesKm2 = (a: string, b: string) => {
  const shared = intersect(
    featureCollection([
      multiPolygon(heldShapeOn(a, '1910-05-30').geometry.coordinates),
      multiPolygon(heldShapeOn(b, '1910-05-31').geometry.coordinates),
    ])
  );

  if (shared === null) {
    return [];
  }

  const polygons =
    shared.geometry.type === 'Polygon'
      ? [shared.geometry.coordinates]
      : shared.geometry.coordinates;

  return polygons.map(rings => area(polygon(rings)) / 1_000_000);
};

describe('the strips of 1910', () => {
  // BND-01
  it.each([
    [VAAL_CORNER, ['Transvaal Colony'], ['Transvaal']],
    [MZIMKULU_MIDDLE, ['Colony of Natal'], ['Natal']],
    [
      MZIMKULU_LOWER,
      ['Cape Colony (British)'],
      ['Cape of Good Hope/Cape Province'],
    ],
  ])(
    'gives %j the colony %j on 1910-05-30 and the province %j on 1910-05-31',
    (place, colony, province) => {
      expect(namesOfPolitiesAt(place, '1910-05-30')).toEqual(colony);
      expect(namesOfPolitiesAt(place, '1910-05-31')).toEqual(province);
    }
  );

  // BND-01
  it.each(STRIPS)(
    'leaves no strip of 1 km² or more where %s lies in %s, at %s',
    (colony, province) => {
      expect(Math.max(0, ...sharedPiecesKm2(colony, province))).toBeLessThan(1);
    }
  );

  // BND-01
  it.each(['griqualand-west-north', 'mzimkulu-middle'])(
    'says in the note of %s that no source fixes its points',
    id => {
      const note = readFileSync('data/shapes/lines.geojson', 'utf8')
        .split('\n')
        .find(line => line.includes(`"id":"${id}"`));

      expect(note).toContain('afrith-provinces-1910');
      expect(note).toMatch(/[Nn]o source fixes/);
    }
  );
});

describe('the area of the Basotho', () => {
  // BND-01
  it('starts the shape of the line of Grey on the day that Moshesh signs, 1858-10-15', () => {
    const froms = configShapesOf(['basotho']).map(({ from }) => from);

    expect(froms).toContain('1858-10-15');
    expect(froms).not.toContain('1858-09-29');
    expect(configOf('basotho', '1858-10-15')).toMatchObject({
      precision: 'day',
      startKind: 'event',
    });
    expect(noteOf('basotho', '1858-10-15')).toContain(
      'on 15 October 1858 (p. 76)'
    );
    expect(noteOf('basotho', '1858-10-15')).toContain(
      'Theal gives 29 September 1858 for the line (p. 74)'
    );
  });
});

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** The cells of the row of `docs/requirements.md` that starts with `name`, and the day of each date cell. */
const requirementsRow = (name: string) => {
  const line = readFileSync('docs/requirements.md', 'utf8')
    .split('\n')
    .find(text => text.startsWith(`| ${name} `));
  const cells = (line ?? '').split('|').map(cell => cell.trim());
  const isoOf = (cell: string) => {
    const [day, month, year] = cell.split(' ');

    return `${year}-${String(MONTHS.indexOf(month) + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
  };

  return {
    cells,
    from: isoOf(cells[2]),
    notes: cells.at(-2)!,
    to: isoOf(cells[3]),
  };
};

/** The first and last day of the shapes of a Polity in the data. */
const spanOf = (polity: string) => {
  const shapes = shapesOfAny([polity]);

  return {
    from: fromDay(asDay(Math.min(...shapes.map(({ validFrom }) => validFrom)))),
    to: fromDay(asDay(Math.max(...shapes.map(({ validTo }) => validTo!)))),
  };
};

describe('the cells of docs/requirements.md', () => {
  // BND-01
  it.each([
    ['Republic of Natalia', 'natalia', 'to'],
    ['Orange River Sovereignty', 'orange-river-sovereignty', 'to'],
    ['Orange Free State', 'orange-free-state-republic', 'from'],
    ['Transkeian Territories', 'transkeian-territories', 'from'],
    ['British Bechuanaland', 'british-bechuanaland', 'from'],
    ['Zoutpansberg', 'zoutpansberg', 'to'],
    ['Walvis Bay', 'walvis-bay', 'to'],
  ] as const)(
    'gives the %s row the same %s day as the data',
    (name, polity, end) => {
      expect(requirementsRow(name)[end]).toBe(spanOf(polity)[end]);
    }
  );

  // BND-04
  it.each([
    ['Republic of Natalia', '12 May 1843 to 8 Aug 1843'],
    ['Natal', '12 May 1843 to 8 Aug 1843'],
    ['South African Republic (ZAR)', '16 Dec 1880 to 8 Aug 1881'],
    ['British Transvaal', '16 Dec 1880 to 8 Aug 1881'],
  ])('names the contested claim in the notes of %s', (name, days) => {
    expect(requirementsRow(name).notes).toContain(days);
    expect(requirementsRow(name).notes).toContain('[BND-04](#bnd-04)');
  });

  // BND-01
  it.each([
    [
      'South African Republic (ZAR)',
      '"Transvaal State" from 8 Aug 1881 to 8 Aug 1884',
    ],
    ['Transvaal Colony', '"The Transvaal" from 1 Sep 1900 to 25 Oct 1900'],
    ['Griqualand East', '"Nomansland" from 22 Oct 1873 to 25 Dec 1878'],
    ['Griqualand East', '"Mount Ayliff" from 1 Oct 1879 to 25 Oct 1886'],
    ['British Bechuanaland', 'Bechuanaland from 23 Mar 1885 to 30 Sep 1885'],
  ])('writes the day after the last day in the notes of %s', (name, text) => {
    expect(requirementsRow(name).notes).toContain(text);
  });
});
