/** The tint check: each drawn Polity has a `map.polity` tint, and each tint has an id in `data/polities.json`. */

/** The tint of a Polity with no tint of its own: it has no id. */
const FALLBACK = 'default';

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
