import type { ExportReads } from '#ks/lib/domain/export/types.ts';

/** The groups of an opened Tree that an export reads. `TreeRepository` has each of them. */
type PagedTree = {
  persons: { page: ExportReads['persons'] };
  pins: { page: ExportReads['pins'] };
  places: {
    page: ExportReads['places'];
    pageNames: ExportReads['placeNames'];
  };
  relationships: { page: ExportReads['relationships'] };
};

/** The five page reads of an export, from the groups of an opened Tree (NFR-04). */
export const exportReads = (tree: PagedTree): ExportReads => ({
  persons: tree.persons.page,
  pins: tree.pins.page,
  placeNames: tree.places.pageNames,
  places: tree.places.page,
  relationships: tree.relationships.page,
});
