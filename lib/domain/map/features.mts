import polylabel from 'polylabel';

import type { PolityLookup } from '#ks/lib/domain/boundaries/lookup/types.ts';
import type {
  BoundaryData,
  BoundaryVersion,
  Day,
  Source,
} from '#ks/lib/domain/boundaries/types.ts';
import type { BorderFeature, Coast } from '#ks/lib/domain/map/borders/types.ts';
import type {
  PolityCollection,
  PolityFeature,
} from '#ks/lib/domain/map/types.ts';

import { citedSources } from '#ks/lib/domain/boundaries/model.mts';
import { borderLines } from '#ks/lib/domain/map/borders/borders.mts';
import { overlaps } from '#ks/lib/domain/validity/validity.mts';

/** A fraction of a degree, about 1 km. */
const LABEL_PRECISION = 0.01;

const ringArea = (ring: number[][]): number =>
  Math.abs(
    ring.reduce(
      (sum, [x, y], index) =>
        sum +
        x * ring[(index + 1) % ring.length][1] -
        ring[(index + 1) % ring.length][0] * y,
      0
    ) / 2
  );

/** The point furthest inside the largest polygon, so a label never sits on an edge. */
const labelPoint = (version: BoundaryVersion): number[] => {
  const largest = version.geometry.coordinates.reduce((best, polygon) =>
    ringArea(polygon[0]) > ringArea(best[0]) ? polygon : best
  );

  return polylabel(largest, LABEL_PRECISION).slice(0, 2);
};

/**
 * Every Boundary version as one feature, and one label point per name row,
 * each with `validFrom` and `validTo` so the Map date filter applies.
 */
export const polityCollection = (data: BoundaryData): PolityCollection => ({
  features: [
    ...data.boundaries.map((version): PolityFeature => ({
      geometry: version.geometry,
      properties: {
        confidence: version.confidence,
        contested: version.contested,
        kind: 'boundary',
        polity: version.polity,
        validFrom: version.validFrom,
        validTo: version.validTo,
      },
      type: 'Feature',
    })),
    ...data.names.flatMap((row): PolityFeature[] =>
      data.boundaries
        .filter(
          version => version.polity === row.polity && overlaps(version, row)
        )
        .map((version): PolityFeature => ({
          geometry: { coordinates: labelPoint(version), type: 'Point' },
          properties: {
            kind: 'label',
            name: row.name,
            polity: row.polity,
            validFrom: Math.max(row.validFrom, version.validFrom),
            validTo:
              row.validTo === null || version.validTo === null
                ? (row.validTo ?? version.validTo)
                : Math.min(row.validTo, version.validTo),
          },
          type: 'Feature',
        }))
    ),
  ],
  type: 'FeatureCollection',
});

/**
 * The public file of the map: the `polities` features, the border lines that `borderLines` draws
 * from the Polity-level Boundary versions and the coast, and the credits of the sources that they cite.
 */
export const boundaryFile = (
  data: BoundaryData,
  coast: Coast
): {
  features: (BorderFeature | PolityFeature)[];
  sources: Source[];
  type: 'FeatureCollection';
} => {
  const { features, type } = polityCollection(data);

  return {
    features: [
      ...features,
      ...borderLines(
        data.boundaries.filter(({ level }) => level === 'polity'),
        coast
      ),
    ],
    sources: citedSources(data),
    type,
  };
};

/**
 * The lookup that `politiesAt` reads, from the features of `polityCollection`. A label feature holds
 * a name row clipped to one Boundary version, so the rows match those of the `BoundaryData`.
 */
export const lookupOf = ({ features }: PolityCollection): PolityLookup => ({
  boundaries: features
    .filter(({ properties }) => properties.kind === 'boundary')
    .map(({ geometry, properties }) => ({
      geometry: geometry as BoundaryVersion['geometry'],
      polity: String(properties.polity),
      validFrom: properties.validFrom as Day,
      validTo: properties.validTo as Day | null,
    })),
  names: features
    .filter(({ properties }) => properties.kind === 'label')
    .map(({ properties }) => ({
      name: String(properties.name),
      polity: String(properties.polity),
      validFrom: properties.validFrom as Day,
      validTo: properties.validTo as Day | null,
    })),
  parents: [],
  types: [],
});
