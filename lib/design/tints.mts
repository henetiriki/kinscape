/** The tint check: each drawn Polity has a `map.polity` tint, and each tint has an id in `data/polities.json`. */

import type { TintSpan } from '#ks/lib/design/types.ts';

import { labDistance } from '#ks/lib/design/contrast.mts';
import { indexBy } from '#ks/lib/domain/map/index-by.mts';

/** The tint of a Polity with no tint of its own: it has no id. */
const FALLBACK = 'default';

/** The least colour distance (CIE76) of two neighbours: #1692 D4. */
const MIN_DISTANCE = 6;

/** The spans that name each line. */
const byLine = (spans: TintSpan[]): Map<string, TintSpan[]> =>
  indexBy(spans, ({ lines }) => new Set(lines));

/** Two contested spans with the same days and the same lines: two claims on one land. */
const sameClaim = (a: TintSpan, b: TintSpan): boolean => {
  const lines = new Set(a.lines);
  const other = new Set(b.lines);

  return (
    a.contested &&
    b.contested &&
    a.from === b.from &&
    a.to === b.to &&
    lines.size === other.size &&
    [...lines].every(line => other.has(line))
  );
};

/** The first day that two spans of two Polities both hold, if it is before `before`. */
const borderStart = (
  a: TintSpan,
  b: TintSpan,
  before: string
): string | undefined => {
  const start = a.from > b.from ? a.from : b.from;
  const ends = [a.to, b.to].filter(to => to !== null);
  const end = ends.length > 0 ? ends.reduce((x, y) => (x < y ? x : y)) : null;

  return a.polity !== b.polity &&
    !sameClaim(a, b) &&
    (end === null || start < end) &&
    start < before
    ? start
    : undefined;
};

/** The first day of the border of each pair of Polities, keyed by their two ids in order. */
const borderStarts = (
  spans: TintSpan[],
  before: string
): Map<string, string> => {
  const starts = new Map<string, string>();

  for (const group of byLine(spans).values()) {
    for (const [index, a] of group.entries()) {
      for (const b of group.slice(index + 1)) {
        const start = borderStart(a, b, before);
        const key = [a.polity, b.polity].toSorted().join(' ');
        const first = starts.get(key);

        if (start !== undefined && (first === undefined || start < first)) {
          starts.set(key, start);
        }
      }
    }
  }

  return starts;
};

/**
 * One message per pair of Polities that share a border before `before` and have tints under 6.0 apart.
 * Two spans of two Polities share a border if they name one line on one day. The check indexes the spans
 * by line, so it makes no loop over all pairs of shapes.
 */
export const neighbourProblems = (
  spans: TintSpan[],
  tints: Record<string, string>,
  before: string
): string[] =>
  [...borderStarts(spans, before)].flatMap(([key, start]) => {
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
