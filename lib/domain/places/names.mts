import type {
  NamedPlace,
  Place,
  PlaceNames,
} from '#ks/lib/domain/places/types.ts';

/**
 * The Places that have a name, each with its names. A Place with no name is left out. The
 * `version` is the one read with the names: the two reads are not one snapshot, and a save with
 * that version conflicts if another save changed the names between them.
 */
export const namedPlaces = (
  places: readonly Place[],
  names: readonly PlaceNames[]
): NamedPlace[] => {
  const byPlace = new Map(names.map(entry => [entry.placeId, entry]));

  return places.flatMap(place => {
    const own = byPlace.get(place.id);

    return own === undefined
      ? []
      : [{ ...place, names: own.names, version: own.version }];
  });
};
