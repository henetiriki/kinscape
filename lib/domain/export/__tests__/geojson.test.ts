import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import type { PolityLookup } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type { ExportReads } from '@ks/lib/domain/export/types.ts';

import {
  BLOEMFONTEIN,
  JOHANNESBURG,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { lookupFor } from '@ks/lib/domain/boundaries/polities-at.mts';
import { EMPTY_READS } from '@ks/lib/domain/export/__tests__/empty-reads';
import {
  ANA,
  BEN,
  PLACE,
  PLACED_PIN,
  seedExport,
  UNPLACED_PIN,
} from '@ks/lib/domain/export/__tests__/seed';
import { written } from '@ks/lib/domain/export/__tests__/written';
import {
  pinFeature,
  pinsGeojson,
  polityText,
} from '@ks/lib/domain/export/geojson.mts';
import { parsePinId } from '@ks/lib/domain/ids/ids.mts';
import {
  personIdOf,
  pinIdOf,
  spannedPinOf,
} from '@ks/lib/domain/pins/__tests__/map-pin.ts';
import { PAGE_SIZE } from '@ks/lib/domain/trees/page.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

const EMPTY: PolityLookup = {
  boundaries: [],
  names: [],
  parents: [],
  types: [],
};
const DATA = loadAppData();

/** The members that RFC 7946 sets for a FeatureCollection of Points and null geometries. */
const featureCollection = z.strictObject({
  features: z.array(
    z.strictObject({
      geometry: z.union([
        z.null(),
        z.strictObject({
          coordinates: z.tuple([
            z.number().min(-180).max(180),
            z.number().min(-90).max(90),
          ]),
          type: z.literal('Point'),
        }),
      ]),
      properties: z.record(z.string(), z.unknown()),
      type: z.literal('Feature'),
    })
  ),
  type: z.literal('FeatureCollection'),
});

/** A synthetic Pin with the ids of the placed Pin of `seedExport`. Its span is its date. */
const residenceOf = (qualifier: Qualifier, date1: string, date2?: string) =>
  spannedPinOf('residence', qualifier, date1, {
    date2,
    id: 'd1',
    person: 'a1',
  });

const run = (reads: ExportReads, lookup = EMPTY) =>
  written(write => pinsGeojson(reads, lookup, write));

// PIN-05
describe('polityText', () => {
  it('joins the rows with "; ", with the days of a row that has them (D5)', () => {
    expect(
      polityText([
        {
          days: '1 January 1850 – 31 December 1899',
          name: 'Orange Free State',
        },
        { days: 'From 1 January 1900', name: 'Orange River Colony' },
      ])
    ).toBe(
      'Orange Free State (1 January 1850 – 31 December 1899); Orange River Colony (From 1 January 1900)'
    );
    expect(polityText([{ name: 'Transvaal' }])).toBe('Transvaal');
    expect(polityText([])).toBe('');
  });

  // BND-10 (#1662 plan D4)
  it('marks an area, with and without days', () => {
    expect(
      polityText([
        { name: 'Cape Colony', type: 'Colony' },
        { name: 'Gcaleka', type: 'Approximate area' },
      ])
    ).toBe('Cape Colony; Gcaleka, approximate area');
    expect(
      polityText([
        {
          days: 'From 1 January 1836',
          name: 'Gcaleka',
          type: 'Approximate area',
        },
      ])
    ).toBe('Gcaleka, approximate area (From 1 January 1836)');
  });

  // EXP-05
  it('marks a district, with and without days', () => {
    expect(
      polityText([
        { name: 'Graaff-Reinet', type: 'District' },
        { name: 'Cape Colony (British)', type: 'Colony' },
      ])
    ).toBe('Graaff-Reinet, district; Cape Colony (British)');
    expect(
      polityText([
        {
          days: 'From 1 January 1836',
          name: 'Graaff-Reinet',
          type: 'District',
        },
      ])
    ).toBe('Graaff-Reinet, district (From 1 January 1836)');
  });

  // EXP-05
  it('marks a district that is a contested claim, then the claim', () => {
    expect(
      polityText([
        {
          contested: true,
          name: 'Graaff-Reinet',
          type: 'District · contested claim',
        },
      ])
    ).toBe('Graaff-Reinet, district, contested claim');
  });

  // BND-04
  it('marks a contested claim, before its days, and no other row', () => {
    expect(
      polityText([
        {
          contested: true,
          days: '1 September 1900 – 30 May 1902',
          name: 'South African Republic',
          type: 'Republic · contested claim',
        },
        { name: 'Union of South Africa', type: 'Country' },
      ])
    ).toBe(
      'South African Republic, contested claim (1 September 1900 – 30 May 1902); Union of South Africa'
    );
  });
});

describe('pinFeature', () => {
  it('gives a Point at the longitude and latitude, and the properties', () => {
    expect(
      pinFeature(residenceOf('EXACT', '1950'), 'Ana Smit', JOHANNESBURG, DATA)
    ).toEqual({
      geometry: { coordinates: [28.0473, -26.2041], type: 'Point' },
      properties: {
        date: '1950',
        eventType: 'residence',
        person: 'Ana Smit',
        personId: ANA,
        pinId: PLACED_PIN,
        polity: 'Transvaal; Union of South Africa',
      },
      type: 'Feature',
    });
  });

  // PIN-05, EXP-05
  it('names the district, the Orange Free State and the Union for a Pin at Bloemfontein dated 1950', () => {
    expect(
      pinFeature(residenceOf('EXACT', '1950'), 'Ana Smit', BLOEMFONTEIN, DATA)
        .properties.polity
    ).toBe('Bloemfontein, district; Orange Free State; Union of South Africa');
  });

  // PIN-05, EXP-05
  it('keeps the parents on a lookup that lookupFor narrowed', () => {
    const narrow = lookupFor(BLOEMFONTEIN, DATA);

    expect(
      pinFeature(residenceOf('EXACT', '1950'), 'Ana Smit', BLOEMFONTEIN, narrow)
        .properties.polity
    ).toBe('Bloemfontein, district; Orange Free State; Union of South Africa');
  });

  // PIN-10
  it('gives null geometry and an empty polity for a Pin with no Place', () => {
    expect(
      pinFeature(residenceOf('EXACT', '1950'), 'Ana Smit', undefined, DATA)
    ).toMatchObject({
      geometry: null,
      properties: { polity: '' },
      type: 'Feature',
    });
  });

  // PIN-05
  it('names each Polity with its days for a Residence that crosses a border change', () => {
    const feature = pinFeature(
      residenceOf('FROM', '1990', '2000'),
      'Ana Smit',
      JOHANNESBURG,
      DATA
    );

    expect(feature.properties.polity).toBe(
      'Transvaal (1 January 1990 – 26 April 1994); Pretoria-Witwatersrand-Vereeniging (27 April 1994 – 2 July 1995); Gauteng (3 July 1995 – 31 December 2000); Republic of South Africa (1 January 1990 – 31 December 2000)'
    );
  });
});

describe('pinsGeojson', () => {
  it('gives one Feature for each Pin, with the name of the Person and the point of the Place', async () => {
    const { file } = await run(await seedExport());

    expect(featureCollection.parse(file).features).toHaveLength(2);
    expect(file.features[0]).toMatchObject({
      geometry: { coordinates: [18.4, -33.9], type: 'Point' },
      properties: {
        date: '1850',
        person: 'Ana Smit',
        personId: ANA,
        pinId: PLACED_PIN,
      },
    });
    expect(file.features[1]).toMatchObject({
      geometry: null,
      properties: {
        date: 'ABT 1860',
        person: 'Ben Smit',
        personId: BEN,
        pinId: UNPLACED_PIN,
        polity: '',
      },
    });
  });

  it('gives a FeatureCollection with no Features for a Tree with no Pins', async () => {
    const { file } = await run(EMPTY_READS);

    expect(featureCollection.parse(file)).toEqual({
      features: [],
      type: 'FeatureCollection',
    });
  });

  it('gives each Pin once over more than one page, and an empty name for a missing Person', async () => {
    const reads = await seedExport();
    const [first] = await reads.pins();
    const pins = Array.from({ length: PAGE_SIZE + 1 }, (_, index) => ({
      ...first,
      id: parsePinId(
        `01900000-0000-7000-b000-${String(index).padStart(12, '0')}`
      )!,
      personId: personIdOf('ff'),
    }));
    const { chunks, file } = await run({
      ...reads,
      pins: async after => {
        const start =
          after === undefined ? 0 : pins.findIndex(pin => pin.id === after) + 1;

        return pins.slice(start, start + PAGE_SIZE);
      },
    });

    expect(file.features).toHaveLength(PAGE_SIZE + 1);
    expect(file.features[0].properties.person).toBe('');
    expect(chunks).toHaveLength(4);
  });

  // PIN-05
  it('gives each Pin of one Place the polity text of the whole lookup', async () => {
    const reads = await seedExport();
    const [seeded] = await reads.places();
    const place = { ...seeded, ...JOHANNESBURG };
    const first = spannedPinOf('residence', 'EXACT', '1950', {
      id: 'd1',
      person: 'a1',
      placeId: PLACE,
    });
    const expected = pinFeature(first, 'Ana Smit', place, DATA).properties
      .polity;
    const { file } = await run(
      {
        ...reads,
        pins: async after =>
          after === undefined
            ? [
                first,
                { ...first, id: pinIdOf('d3') },
                { ...first, id: pinIdOf('d4') },
              ]
            : [],
        places: async after => (after === undefined ? [place] : []),
      },
      DATA
    );

    expect(expected).not.toBe('');
    expect(
      file.features.map(
        (feature: { properties: { polity: string } }) =>
          feature.properties.polity
      )
    ).toEqual([expected, expected, expected]);
  });
});
