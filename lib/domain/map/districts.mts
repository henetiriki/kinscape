import type { BoundaryVersion, Day } from '#ks/lib/domain/boundaries/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { isCurrentOn, merge } from '#ks/lib/domain/validity/validity.mts';

/** The days of each list of versions: the page asks on each request, and the list does not change. */
const kept = new WeakMap<readonly BoundaryVersion[], Validity[]>();

/**
 * The days of each district, with no geometry: what the Layers panel needs on the client. A
 * district holds the merged days of all its versions, so its spans do not overlap and two shapes on
 * one day count once.
 */
export const districtDays = (
  boundaries: readonly BoundaryVersion[]
): Validity[] => {
  const found = kept.get(boundaries);

  if (found) return found;

  const versions = new Map<string, BoundaryVersion[]>();

  for (const version of boundaries) {
    if (version.level === 'district') {
      versions.set(version.polity, [
        ...(versions.get(version.polity) ?? []),
        version,
      ]);
    }
  }

  const days = [...versions.values()].flatMap(list => merge(list));

  kept.set(boundaries, days);

  return days;
};

/** How many of `districts` hold `day`. */
export const districtCount = (
  districts: readonly Validity[],
  day: Day
): number => districts.filter(span => isCurrentOn(span, day)).length;
