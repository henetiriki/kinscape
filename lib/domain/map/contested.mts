import type { BoundaryVersion } from '#ks/lib/domain/boundaries/types.ts';
import type { ContestedArea } from '#ks/lib/domain/map/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { asDay } from '#ks/lib/domain/boundaries/model.mts';
import { overlaps } from '#ks/lib/domain/validity/validity.mts';

/** The days that two spans share. Check `overlaps` first: for spans that share none the result is empty or reversed. */
export const common = (a: Validity, b: Validity): Validity => ({
  validFrom: asDay(Math.max(a.validFrom, b.validFrom)),
  validTo:
    a.validTo === null || b.validTo === null
      ? (a.validTo ?? b.validTo)
      : asDay(Math.min(a.validTo, b.validTo)),
});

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
 * versions, grouped by their geometry. One pass over the versions, with a `Map` keyed by the
 * geometry, so no loop compares two versions. An area holds the days that all its claims hold, and
 * the claims, the one that started first leading. A group with no day in common gives no area.
 */
export const contestedAreas = (
  boundaries: readonly BoundaryVersion[]
): ContestedArea[] => {
  const groups = new Map<string, BoundaryVersion[]>();

  for (const version of boundaries) {
    if (version.contested && version.level === 'polity') {
      const key = JSON.stringify(version.geometry);

      groups.set(key, [...(groups.get(key) ?? []), version]);
    }
  }

  const first = firstDays(boundaries);

  return [...groups.values()].flatMap(group => {
    // `common` only narrows a span, so a reversed result stays reversed and `overlaps` rejects it.
    const span = group
      .map(({ validFrom, validTo }) => ({ validFrom, validTo }))
      .reduce(common);

    if (group.length < 2 || !overlaps(span, span)) return [];

    return [
      {
        geometry: group[0].geometry,
        validFrom: span.validFrom,
        validTo: span.validTo,
        versions: group.toSorted(
          (a, b) => (first.get(a.polity) ?? 0) - (first.get(b.polity) ?? 0)
        ),
      },
    ];
  });
};
