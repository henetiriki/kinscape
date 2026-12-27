/** The tint check: each drawn Polity has a `map.polity` tint, and each tint has an id in `data/polities.json`. */

import { labDistance } from '#ks/lib/design/contrast.mts';

/** The tint of a Polity with no tint of its own: it has no id. */
const FALLBACK = 'default';

/** The least colour distance (CIE76) of two neighbours: #1692 D4. */
const MIN_DISTANCE = 6;

/** A shape of a Polity: the days are `YYYY-MM-DD`, `to` is the first day after it, and `lines` are its line ids. */
export type TintSpan = {
  from: string;
  lines: string[];
  polity: string;
  to: string;
};

/**
 * One message per pair of Polities that share a border before `before` and have tints under 6.0 apart.
 * Two spans of two Polities share a border if they name one line on one day. The spans are indexed by
 * line, so there is no loop over all pairs of shapes.
 */
export const neighbourProblems = (
  spans: TintSpan[],
  tints: Record<string, string>,
  before: string
): string[] => {
  const byLine = new Map<string, TintSpan[]>();

  for (const span of spans) {
    for (const line of new Set(span.lines)) {
      byLine.set(line, [...(byLine.get(line) ?? []), span]);
    }
  }

  // The first day of the border of each pair, keyed by the two ids in order.
  const starts = new Map<string, string>();

  for (const group of byLine.values()) {
    for (const [index, a] of group.entries()) {
      for (const b of group.slice(index + 1)) {
        const start = a.from > b.from ? a.from : b.from;
        const end = a.to < b.to ? a.to : b.to;

        if (a.polity !== b.polity && start < end && start < before) {
          const key = [a.polity, b.polity].toSorted().join(' ');
          const first = starts.get(key);

          starts.set(key, first === undefined || start < first ? start : first);
        }
      }
    }
  }

  return [...starts].flatMap(([key, start]) => {
    const [a, b] = key.split(' ');
    const distance = labDistance(
      tints[a] ?? tints[FALLBACK],
      tints[b] ?? tints[FALLBACK]
    );

    return distance < MIN_DISTANCE
      ? [
          `${a} and ${b} share a border from ${start}, with a colour distance of ${distance.toFixed(1)}`,
        ]
      : [];
  });
};

/**
 * One message per drawn Polity with no tint, then one per tint but `default` with no id.
 * `drawn` holds the Polities of the shapes that are no area; a repeat gives one message.
 */
export const tintProblems = (
  tints: string[],
  drawn: string[],
  ids: string[]
): string[] => {
  const tinted = new Set(tints);
  const known = new Set(ids);

  return [
    ...[...new Set(drawn)]
      .filter(id => !tinted.has(id))
      .map(id => `${id} is drawn and has no map.polity tint`),
    ...tints
      .filter(key => key !== FALLBACK && !known.has(key))
      .map(
        key => `${key} is a map.polity tint with no id in data/polities.json`
      ),
  ];
};
