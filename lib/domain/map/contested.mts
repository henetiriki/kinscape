import type { BoundaryData, Day } from '#ks/lib/domain/boundaries/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { polityVersions } from '#ks/lib/domain/map/coverage.mts';
import { isCurrentOn } from '#ks/lib/domain/validity/validity.mts';

// The areas of one BoundaryData. A request that reuses the data makes no new key, and the geometry text is the costly part.
const AREAS = new WeakMap<BoundaryData, Validity[]>();

/**
 * The days of each contested area: contested Boundary versions of the level `polity` with the same
 * shape and the same days are one area (two governments that claim one land).
 */
export const contestedAreas = (data: BoundaryData): Validity[] => {
  const known = AREAS.get(data);

  if (known) {
    return known;
  }

  const areas = new Map<string, Validity>();

  for (const { contested, geometry, validFrom, validTo } of polityVersions(
    data
  )) {
    if (contested) {
      areas.set(`${validFrom}|${validTo}|${JSON.stringify(geometry)}`, {
        validFrom,
        validTo,
      });
    }
  }

  const result = [...areas.values()];

  AREAS.set(data, result);

  return result;
};

/** How many of `areas` hold `day`. */
export const contestedCount = (areas: readonly Validity[], day: Day): number =>
  areas.filter(area => isCurrentOn(area, day)).length;
