import type { BoundaryVersion } from '#ks/lib/domain/boundaries/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { byList } from '#ks/lib/domain/map/memo.mts';
import { countOn, merge } from '#ks/lib/domain/validity/validity.mts';

/**
 * The days of each district, with no geometry: what the Layers panel needs on the client. A
 * district holds the merged days of all its versions, so its spans do not overlap and two shapes on
 * one day count once.
 */
export const districtDays = byList((boundaries): Validity[] => {
  const versions = new Map<string, BoundaryVersion[]>();

  for (const version of boundaries) {
    if (version.level === 'district') {
      versions.set(version.polity, [
        ...(versions.get(version.polity) ?? []),
        version,
      ]);
    }
  }

  return [...versions.values()].flatMap(list => merge(list));
});

/** How many of `districts` hold `day`. */
export const districtCount = countOn;
