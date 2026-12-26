import type { z } from 'zod';

import type { BoundaryVersion } from '@ks/lib/domain/boundaries/types.ts';
import type { coast } from '@ks/lib/domain/map/borders/schemas.mts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

/** A border line of the `polities` source: one chain of edges that stays the same over its dates. */
export type BorderFeature = {
  geometry: { coordinates: Point[]; type: 'LineString' };
  properties: {
    confidence: BoundaryVersion['confidence'];
    kind: BorderKind;
  } & Validity;
  type: 'Feature';
};

/** The `kind` of a line: `border` of a colony, `area-border` of an area. */
export type BorderKind = 'area-border' | 'border';

/** The coordinate list of each line of the coastline. */
export type Coast = z.output<typeof coast>;

/** The grid of the coastline segments, the memo of `isCoast` and the set of coastline points. */
export type CoastIndex = {
  grid: Map<string, [Point, Point][]>;
  near: Map<string, boolean>;
  points: Set<string>;
};

/** One coordinate pair of a line. */
export type Point = Coast[number][number];
