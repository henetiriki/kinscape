import type { BoundaryData, Day } from '#ks/lib/domain/boundaries/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { current, merge } from '#ks/lib/domain/validity/validity.mts';

/** The days that have a Boundary version, as sorted spans that touch or overlap merged. */
export const boundaryCoverage = (data: BoundaryData): Validity[] =>
  merge(data.boundaries);

/** Whether a Boundary version is valid on `day`. */
export const hasBorders = (coverage: Validity[], day: Day): boolean =>
  current(coverage, day).length > 0;
