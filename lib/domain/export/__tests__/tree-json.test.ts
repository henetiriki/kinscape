import { describe, expect, it } from 'vitest';

import type { Relationship } from '@ks/lib/domain/relationships/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  ANA,
  BEN,
  PLACE,
  PLACED_PIN,
  seedExport,
  SPOUSES,
  UNPLACED_PIN,
} from '@ks/lib/domain/export/__tests__/seed';
import { treeJson } from '@ks/lib/domain/export/tree-json.mts';

const DAY = toDay('2026-12-20');

/** The text of `treeJson`, and the chunks that made it. */
const run = async (reads: Parameters<typeof treeJson>[0]) => {
  const chunks: string[] = [];

  await treeJson(reads, DAY, chunk => chunks.push(chunk));

  return { chunks, file: JSON.parse(chunks.join('')) };
};

// NFR-04
describe('treeJson', () => {
  it('starts with the format and the export day, then holds each row type (D4)', async () => {
    const { file } = await run(await seedExport());

    expect(Object.keys(file)).toEqual([
      'format',
      'exported',
      'persons',
      'relationships',
      'places',
      'placeNames',
      'pins',
    ]);
    expect(file.format).toBe(1);
    expect(file.exported).toBe('2026-12-20');
  });

  it('holds each saved field of each Person, with dates as GEDCOM text and no living flag (D7)', async () => {
    const { file } = await run(await seedExport());

    expect(file.persons).toEqual([
      {
        birth: '1850',
        deceased: false,
        givenNames: 'Ana',
        id: ANA,
        maidenName: '',
        notes: '',
        sex: 'U',
        surname: 'Smit',
        variants: [],
        version: 1,
      },
      {
        deceased: false,
        givenNames: 'Ben',
        id: BEN,
        maidenName: '',
        notes: '',
        sex: 'U',
        surname: 'Smit',
        variants: [],
        version: 1,
      },
    ]);
  });

  it('holds the Relationship, the Place, its name and the two Pins', async () => {
    const { file } = await run(await seedExport());

    expect(file.relationships).toEqual([
      {
        id: SPOUSES,
        marriage: '12 MAR 1870',
        personAId: ANA,
        personBId: BEN,
        type: 'spouse',
        version: 1,
      },
    ]);
    expect(file.places).toEqual([
      {
        id: PLACE,
        latitude: -33.9,
        longitude: 18.4,
        precision: 'town',
        version: 2,
      },
    ]);
    expect(file.placeNames).toEqual([
      {
        names: [{ from: '1652', name: 'Kaapstad' }],
        placeId: PLACE,
        version: 2,
      },
    ]);
    expect(file.pins).toEqual([
      {
        address: '',
        date: '1850',
        eventType: 'birth',
        id: PLACED_PIN,
        notes: '',
        personId: ANA,
        placeId: PLACE,
        sources: '',
        version: 1,
      },
      {
        address: '',
        date: 'ABT 1860',
        eventType: 'residence',
        id: UNPLACED_PIN,
        notes: '',
        personId: BEN,
        sources: '',
        version: 1,
      },
    ]);
  });

  it('holds a parent link with its subtype and no date', async () => {
    const reads = await seedExport();
    const link = {
      childId: ANA,
      id: SPOUSES,
      parentId: BEN,
      subtype: 'biological',
      type: 'parent',
      version: 3,
    } as const;
    const { file } = await run({
      ...reads,
      relationships: async after =>
        after === undefined ? [link as unknown as Relationship] : [],
    });

    expect(file.relationships).toEqual([link]);
  });

  it('writes an empty array for an empty Tree', async () => {
    const empty = async () => [];
    const { file } = await run({
      persons: empty,
      pins: empty,
      placeNames: empty,
      places: empty,
      relationships: empty,
    });

    expect(file.pins).toEqual([]);
    expect(file.persons).toEqual([]);
  });

  it('writes one chunk for each page, so no string holds the whole Tree', async () => {
    const reads = await seedExport();
    const { chunks } = await run({
      ...reads,
      persons: async after => (await reads.persons(after)).slice(0, 1),
    });

    expect(chunks.length).toBeGreaterThan(7);
    expect(chunks[0]).toBe('{"format":1,"exported":"2026-12-20",');
  });
});
