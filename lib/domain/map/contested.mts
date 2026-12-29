import type { BoundaryVersion, Day } from '#ks/lib/domain/boundaries/types.ts';
import type { ContestedArea } from '#ks/lib/domain/map/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import {
  common,
  isCurrentOn,
  merge,
  overlaps,
} from '#ks/lib/domain/validity/validity.mts';

/** The first day of each Polity: the earliest `validFrom` of all its versions. */
const firstDays = (boundaries: readonly BoundaryVersion[]) => {
  const days = new Map<string, number>();

  for (const { polity, validFrom } of boundaries) {
    days.set(polity, Math.min(days.get(polity) ?? Infinity, validFrom));
  }

  return days;
};

/**
 * The lands that two or more Polities claim on the same days (BND-04): the contested Polity-level
 * versions, grouped by their geometry and then by Polity. One pass over the versions, with a `Map`
 * keyed by the geometry, so no loop compares two versions. A Polity holds the days of all its
 * versions, so two versions of one Polity are one claim. An area holds the days that all its claims
 * hold, with one version of each claim, the claim that started first leading. A group with one
 * Polity, or with no day in common, gives no area.
 */
export const contestedAreas = (
  boundaries: readonly BoundaryVersion[]
): ContestedArea[] => {
  const groups = new Map<string, Map<string, BoundaryVersion[]>>();

  for (const version of boundaries) {
    if (version.contested && version.level === 'polity') {
      const key = JSON.stringify(version.geometry);
      const claims = groups.get(key) ?? new Map<string, BoundaryVersion[]>();

      claims.set(version.polity, [
        ...(claims.get(version.polity) ?? []),
        version,
      ]);
      groups.set(key, claims);
    }
  }

  const first = firstDays(boundaries);

  return [...groups.values()].flatMap(polities => {
    const claims = [...polities.values()];

    if (claims.length < 2) return [];

    // A day that every claim holds: each claim narrows the spans that the claims before it share.
    const spans = claims
      .map(versions => merge(versions))
      .reduce((shared, held) =>
        shared.flatMap(a =>
          held.filter(b => overlaps(a, b)).map(b => common(a, b))
        )
      );

    return spans.map(span => ({
      geometry: claims[0][0].geometry,
      validFrom: span.validFrom,
      validTo: span.validTo,
      versions: claims
        .map(versions => versions.find(version => overlaps(version, span))!)
        .toSorted((a, b) => first.get(a.polity)! - first.get(b.polity)!),
    }));
  });
};

/** The days of each list of versions: the page asks on each request, and the list does not change. */
const kept = new WeakMap<readonly BoundaryVersion[], Validity[]>();

/** The days of each contested area, with no geometry: what the date dock needs on the client. */
export const contestedDays = (
  boundaries: readonly BoundaryVersion[]
): Validity[] => {
  const days =
    kept.get(boundaries) ??
    contestedAreas(boundaries).map(({ validFrom, validTo }) => ({
      validFrom,
      validTo,
    }));

  kept.set(boundaries, days);

  return days;
};

/** How many of `areas` hold `day`. */
export const contestedCount = (areas: readonly Validity[], day: Day): number =>
  areas.filter(area => isCurrentOn(area, day)).length;
