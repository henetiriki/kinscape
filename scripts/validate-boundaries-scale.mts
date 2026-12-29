import type { BoundaryData } from '#ks/lib/domain/boundaries/types.ts';

import { boxOf } from '#ks/lib/domain/boundaries/box.mts';
import { validateData } from '#ks/scripts/validate-boundaries.mts';
import { loadBoundaryData } from '#ks/server/boundaries/load.mts';

const DATA_DIR = 'data';

/** The degrees of longitude that one copy moves: more than the width of the data, so no two copies meet. */
export const stepOf = (data: BoundaryData): number => {
  const [west, , east] = boxOf(
    data.boundaries.flatMap(row => row.geometry.coordinates)
  );

  return Math.ceil(east - west) + 1;
};

/** Copy 1 moves `step` east, copy 2 `step` west, copy 3 twice `step` east, and so on. */
export const offsetOf = (copy: number, step: number): number =>
  Math.ceil(copy / 2) * step * (copy % 2 === 1 ? 1 : -1);

/** Moves each position `[x, y]` of nested coordinates `degrees` east. */
const shiftEast = <T extends unknown[]>(value: T, degrees: number): T =>
  (typeof value[0] === 'number'
    ? [value[0] + degrees, ...value.slice(1)]
    : value.map(inner => shiftEast(inner as unknown[], degrees))) as T;

/** `data` with copies of its Boundary versions, until it holds exactly `count` versions. */
export const scaleData = (data: BoundaryData, count: number): BoundaryData => {
  const base = data.boundaries;
  const step = stepOf(data);
  const suffix = (id: string, copy: number): string =>
    copy === 0 ? id : `${id}~${copy}`;
  const copies = Math.ceil(count / base.length);
  const each = <T,>(rows: T[], make: (row: T, copy: number) => T): T[] =>
    Array.from({ length: copies }, (_, copy) =>
      rows.map(row => make(row, copy))
    ).flat();
  /** Copies of `rows`, with the suffix of the copy on the Polity ids that `keys` hold. */
  const renamed = <Key extends string, T extends Record<Key, string>>(
    rows: T[],
    keys: Key[]
  ): T[] =>
    each(rows, (row, copy) => ({
      ...row,
      ...Object.fromEntries(keys.map(key => [key, suffix(row[key], copy)])),
    }));

  return {
    ...data,
    boundaries: each(base, (row, copy) => ({
      ...row,
      geometry: {
        ...row.geometry,
        coordinates: shiftEast(row.geometry.coordinates, offsetOf(copy, step)),
      },
      polity: suffix(row.polity, copy),
    })).slice(0, count),
    names: renamed(data.names, ['polity']),
    parents: renamed(data.parents, ['child', 'parent']),
    polities: renamed(data.polities, ['id']),
    types: renamed(data.types, ['polity']),
  };
};

/** Returns the lines that give the time of each check at `count` versions, the total and the error count. */
export const measure = (count: number, root = DATA_DIR): string[] => {
  const { data, errors } = loadBoundaryData(root);
  const scaled = scaleData(data, count);
  const lines: string[] = [];
  const start = performance.now();
  const found = validateData(scaled, errors, (name, ms) =>
    lines.push(`${name.padEnd(18)}${ms.toFixed(0).padStart(7)} ms`)
  );
  const total = performance.now() - start;

  return [
    `${scaled.boundaries.length} versions`,
    ...lines,
    `total             ${total.toFixed(0).padStart(7)} ms`,
    `per version       ${(total / scaled.boundaries.length).toFixed(2).padStart(7)} ms`,
    `errors            ${String(found.length).padStart(7)}`,
  ];
};

/* v8 ignore next 3 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  measure(Number(process.argv[2] ?? 1640)).forEach(line => console.log(line));
}
