import { describe, expect, it, vi } from 'vitest';

import type { TreeRepository } from '@ks/server/trees/types.ts';

import { exportReads } from '@ks/lib/domain/export/reads.mts';

// NFR-04. Each export read is the page read of its group.
describe('exportReads', () => {
  it('maps each read to the page read of its group', async () => {
    const tree = {
      persons: { page: vi.fn(async () => ['persons']) },
      pins: { page: vi.fn(async () => ['pins']) },
      places: {
        page: vi.fn(async () => ['places']),
        pageNames: vi.fn(async () => ['names']),
      },
      relationships: { page: vi.fn(async () => ['relationships']) },
    } as unknown as TreeRepository;
    const reads = exportReads(tree);

    expect(await reads.persons()).toEqual(['persons']);
    expect(await reads.pins()).toEqual(['pins']);
    expect(await reads.places()).toEqual(['places']);
    expect(await reads.placeNames()).toEqual(['names']);
    expect(await reads.relationships()).toEqual(['relationships']);
  });
});
