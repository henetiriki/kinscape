import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import type { ExportReads } from '@ks/lib/domain/export/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { PLACED_PIN, seedExport } from '@ks/lib/domain/export/__tests__/seed';
import { exportFileName, exportZip } from '@ks/lib/domain/export/zip.mts';
import { parsePinId, uuidV7 } from '@ks/lib/domain/ids/ids.mts';
import { PAGE_SIZE } from '@ks/lib/domain/trees/page.mts';

const DAY = toDay('2026-12-20');
const LOOKUP = { boundaries: [], names: [], parents: [], types: [] };

/** The files of the zip that `exportZip` streams. */
const open = async (reads: ExportReads) =>
  unzipSync(
    new Uint8Array(
      await new Response(exportZip(reads, LOOKUP, DAY)).arrayBuffer()
    )
  );

// NFR-04
describe('exportZip', () => {
  it('holds tree.json, then pins.geojson, for a zip tool (D4)', async () => {
    const files = await open(await seedExport());

    expect(Object.keys(files)).toEqual(['tree.json', 'pins.geojson']);
    expect(JSON.parse(strFromU8(files['tree.json'])).format).toBe(1);
    expect(
      JSON.parse(strFromU8(files['pins.geojson'])).features[0].properties.pinId
    ).toBe(PLACED_PIN);
  });

  it('errors the stream when a read fails', async () => {
    const reads = await seedExport();
    const failing = {
      ...reads,
      persons: async () => {
        throw new Error('read failed');
      },
    };

    await expect(
      new Response(exportZip(failing, LOOKUP, DAY)).arrayBuffer()
    ).rejects.toThrow('read failed');
  });
});

const PAGES = 50;

/** Reads that give `PAGES` pages of Pins whose JSON does not compress well. `calls.pins` counts the page reads. */
const manyPins = async () => {
  const reads = await seedExport();
  const [first] = await reads.pins();
  const rows = Array.from({ length: PAGE_SIZE }, () => ({
    ...first,
    id: parsePinId(uuidV7())!,
    notes: uuidV7(),
  }));
  const calls = { pins: 0 };

  return {
    calls,
    reads: {
      ...reads,
      pins: async () => {
        calls.pins += 1;

        return calls.pins > PAGES ? [] : rows;
      },
    },
  };
};

const settle = () => new Promise(resolve => setTimeout(resolve, 20));

// NFR-04
describe('exportZip with a slow reader', () => {
  it('stops reading pages while the stream holds unread bytes', async () => {
    const { calls, reads } = await manyPins();
    const reader = exportZip(reads, LOOKUP, DAY).getReader();

    await settle();

    expect(calls.pins).toBeGreaterThan(0);
    expect(calls.pins).toBeLessThan(PAGES);

    await reader.cancel();
  });

  it('reads no more pages after the reader cancels', async () => {
    const { calls, reads } = await manyPins();
    const reader = exportZip(reads, LOOKUP, DAY).getReader();

    await reader.read();
    await reader.cancel();

    const atCancel = calls.pins;

    await settle();

    expect(calls.pins).toBe(atCancel);
    expect(atCancel).toBeLessThan(PAGES);
  });
});

describe('exportFileName', () => {
  it('names the zip with the export day (D4)', () => {
    expect(exportFileName(DAY)).toBe('kinscape-2026-12-20.zip');
  });
});
