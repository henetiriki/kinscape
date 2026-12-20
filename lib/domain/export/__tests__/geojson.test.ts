import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import type { PolityLookup } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { ExportReads } from '@ks/lib/domain/export/types.ts';
import type { SpannedPin } from '@ks/lib/domain/pins/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { parseFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  ANA,
  BEN,
  PLACED_PIN,
  seedExport,
  UNPLACED_PIN,
} from '@ks/lib/domain/export/__tests__/seed';
import {
  pinFeature,
  pinsGeojson,
  polityText,
} from '@ks/lib/domain/export/geojson.mts';
import { PAGE_SIZE } from '@ks/lib/domain/trees/page.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

const EMPTY: PolityLookup = { boundaries: [], names: [] };
const DATA = loadAppData();
const JOHANNESBURG = { latitude: -26.2041, longitude: 28.0473 };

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

/** A synthetic Pin with a date as GEDCOM text and the span of that date. */
const pinOf = (date: string, from: string, to: null | string): SpannedPin => {
  const parsed = parseFuzzyDate(date);

  if (!parsed.ok) {
    throw new Error('bad date');
  }

  return {
    address: '',
    date: parsed.value,
    eventType: 'residence',
    id: PLACED_PIN,
    notes: '',
    personId: ANA,
    sources: '',
    span: { validFrom: toDay(from), validTo: to === null ? null : toDay(to) },
    version: 1,
  } as SpannedPin;
};

const run = async (reads: ExportReads, lookup = EMPTY) => {
  const chunks: string[] = [];

  await pinsGeojson(reads, lookup, chunk => chunks.push(chunk));

  return { chunks, file: JSON.parse(chunks.join('')) };
};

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
});

describe('pinFeature', () => {
  it('gives a Point at the longitude and latitude, and the properties', () => {
    expect(
      pinFeature(
        pinOf('1950', '1950-01-01', '1951-01-01'),
        'Ana Smit',
        JOHANNESBURG,
        DATA
      )
    ).toEqual({
      geometry: { coordinates: [28.0473, -26.2041], type: 'Point' },
      properties: {
        date: '1950',
        eventType: 'residence',
        person: 'Ana Smit',
        personId: ANA,
        pinId: PLACED_PIN,
        polity: 'Transvaal',
      },
      type: 'Feature',
    });
  });

  // PIN-10
  it('gives null geometry and an empty polity for a Pin with no Place', () => {
    expect(
      pinFeature(
        pinOf('1950', '1950-01-01', '1951-01-01'),
        'Ana Smit',
        undefined,
        DATA
      )
    ).toMatchObject({
      geometry: null,
      properties: { polity: '' },
      type: 'Feature',
    });
  });

  // PIN-05
  it('names each Polity with its days for a Residence that crosses a border change', () => {
    const feature = pinFeature(
      pinOf('FROM 1990 TO 2000', '1990-01-01', '2001-01-01'),
      'Ana Smit',
      JOHANNESBURG,
      DATA
    );

    expect(feature.properties.polity).toBe(
      'Transvaal (1 January 1990 – 26 April 1994); Pretoria-Witwatersrand-Vereeniging (27 April 1994 – 2 July 1995); Gauteng (3 July 1995 – 31 December 2000)'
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
    const empty = async () => [];
    const { file } = await run({
      persons: empty,
      pins: empty,
      placeNames: empty,
      places: empty,
      relationships: empty,
    });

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
      id: `01900000-0000-7000-b000-${String(index).padStart(12, '0')}`,
      personId: '01900000-0000-7000-8000-0000000000ff',
    })) as SpannedPin[];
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
});
