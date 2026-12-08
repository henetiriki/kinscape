import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type {
  AlonePart,
  SharedPlace,
  ShownPin,
} from '#ks/lib/domain/pins/types.ts';

import { isCurrentOn } from '#ks/lib/domain/validity/validity.mts';

/** Pins share a Place when their positions are equal (#863 D1). The groups keep the order of the Pins. */
export const groupByPlace = (pins: ShownPin[]): ShownPin[][] => {
  const groups = new Map<string, ShownPin[]>();

  for (const pin of pins) {
    const key = `${pin.longitude},${pin.latitude}`;
    const group = groups.get(key);

    if (group) {
      group.push(pin);
    } else {
      groups.set(key, [pin]);
    }
  }

  return [...groups.values()];
};

/**
 * The days on which each Pin of one Place is the only Pin that the Place shows. The map draws a
 * single Pin on those days and a count marker on the others. One sweep over the start and end days
 * of the shown days finds them, so a Place of many Pins costs no pairwise loop.
 */
export const aloneParts = (group: ShownPin[]): AlonePart[] => {
  const starts = new Map<number, ShownPin[]>();
  const ends = new Map<number, ShownPin[]>();
  const at = (days: Map<number, ShownPin[]>, day: number, pin: ShownPin) =>
    days.set(day, [...(days.get(day) ?? []), pin]);

  // An empty `shown` validity would enter the sweep and never leave it.
  for (const pin of group.filter(
    ({ shown }) => shown.validTo !== shown.validFrom
  )) {
    at(starts, pin.shown.validFrom, pin);

    if (pin.shown.validTo !== null) at(ends, pin.shown.validTo, pin);
  }

  const days = [...new Set([...starts.keys(), ...ends.keys()])].toSorted(
    (a, b) => a - b
  );
  const current = new Set<ShownPin>();
  const parts: AlonePart[] = [];

  days.forEach((day, index) => {
    for (const pin of ends.get(day) ?? []) current.delete(pin);
    for (const pin of starts.get(day) ?? []) current.add(pin);

    if (current.size !== 1) return;

    // Each day of the sweep changes which Pins show, so two parts of one Pin never touch.
    const [{ id }] = current;

    parts.push({
      id,
      validFrom: day as Day,
      validTo: (days[index + 1] ?? null) as Day | null,
    });
  });

  return parts;
};

/** Pins in time order: by span start, then by id (#863 plan D5, #1391 D4). */
const byStart = (a: ShownPin, b: ShownPin) =>
  a.span.validFrom - b.span.validFrom || a.id.localeCompare(b.id);

/** Each Place that shows two or more Pins on `day`, with those Pins in time order (#863 D2). */
export const sharedPlaces = (groups: ShownPin[][], day: Day): SharedPlace[] =>
  groups.flatMap(group => {
    const shown = group.filter(pin => isCurrentOn(pin.shown, day));

    return shown.length < 2
      ? []
      : [
          {
            pins: shown.toSorted(byStart),
            position: [shown[0].longitude, shown[0].latitude],
          },
        ];
  });
