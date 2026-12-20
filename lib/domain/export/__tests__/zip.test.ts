import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import type { ExportReads } from '@ks/lib/domain/export/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { PLACED_PIN, seedExport } from '@ks/lib/domain/export/__tests__/seed';
import { exportFileName, exportZip } from '@ks/lib/domain/export/zip.mts';

const DAY = toDay('2026-12-20');
const LOOKUP = { boundaries: [], names: [] };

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

describe('exportFileName', () => {
  it('names the zip with the export day (D4)', () => {
    expect(exportFileName(DAY)).toBe('kinscape-2026-12-20.zip');
  });
});
