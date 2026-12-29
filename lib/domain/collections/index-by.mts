/** The items under each of their keys. An item with no key is under none. */
export const indexBy = <Item,>(
  items: readonly Item[],
  keysOf: (item: Item) => Iterable<string>
): Map<string, Item[]> => {
  const index = new Map<string, Item[]>();

  for (const item of items) {
    for (const key of keysOf(item)) {
      index.set(key, [...(index.get(key) ?? []), item]);
    }
  }

  return index;
};
