import type { ExportReads } from '#ks/lib/domain/export/types.ts';
import type { TreeRepository } from '#ks/server/trees/types.ts';

/** The five page reads of an export, from the groups of an opened Tree (NFR-04). */
export const exportReads = (tree: TreeRepository): ExportReads => ({
  persons: tree.persons.page,
  pins: tree.pins.page,
  placeNames: tree.places.pageNames,
  places: tree.places.page,
  relationships: tree.relationships.page,
});
