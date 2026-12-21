import type { ExportReads } from '@ks/lib/domain/export/types.ts';

const empty = async () => [];

/** The reads of a Tree with no row of any type. */
export const EMPTY_READS: ExportReads = {
  persons: empty,
  pins: empty,
  placeNames: empty,
  places: empty,
  relationships: empty,
};
