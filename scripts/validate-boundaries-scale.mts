import type { BoundaryData } from '#ks/lib/domain/boundaries/types.ts';

import { validateData } from '#ks/scripts/validate-boundaries.mts';
import { loadBoundaryData } from '#ks/server/boundaries/load.mts';

const DATA_DIR = 'data';

/** A copy moves by more than the width of South Africa, so no two copies meet. */
const STEP_DEGREES = 40;

/** Copy 1 moves east, copy 2 west, copy 3 further east, and so on. */
export const offsetOf = (copy: number): number =>
  Math.ceil(copy / 2) * STEP_DEGREES * (copy % 2 === 1 ? 1 : -1);

/** Moves each position `[x, y]` of nested coordinates `degrees` east. */
const shiftEast = <T extends unknown[]>(value: T, degrees: number): T =>
  (typeof value[0] === 'number'
    ? [value[0] + degrees, ...value.slice(1)]
    : value.map(inner => shiftEast(inner as unknown[], degrees))) as T;

/** `data` with copies of its Boundary versions, until it holds exactly `count` versions. */
export const scaleData = (data: BoundaryData, count: number): BoundaryData => {
  const base = data.boundaries;
  const suffix = (id: string, copy: number): string =>
    copy === 0 ? id : `${id}~${copy}`;
  const copies = Math.ceil(count / base.length);
  const each = <T,>(rows: T[], make: (row: T, copy: number) => T): T[] =>
    Array.from({ length: copies }, (_, copy) =>
      rows.map(row => make(row, copy))
    ).flat();

  return {
    ...data,
    boundaries: each(base, (row, copy) => ({
      ...row,
      geometry: {
        ...row.geometry,
        coordinates: shiftEast(row.geometry.coordinates, offsetOf(copy)),
      },
      polity: suffix(row.polity, copy),
    })).slice(0, count),
    names: each(data.names, (row, copy) => ({
      ...row,
      polity: suffix(row.polity, copy),
    })),
    parents: each(data.parents, (row, copy) => ({
      ...row,
      child: suffix(row.child, copy),
      parent: suffix(row.parent, copy),
    })),
    polities: each(data.polities, (row, copy) => ({
      ...row,
      id: suffix(row.id, copy),
    })),
    types: each(data.types, (row, copy) => ({
      ...row,
      polity: suffix(row.polity, copy),
    })),
  };
};

/** Prints the time of each check at `count` versions. */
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
