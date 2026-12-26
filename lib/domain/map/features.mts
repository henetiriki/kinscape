import polylabel from 'polylabel';

import type { PolityLookup } from '#ks/lib/domain/boundaries/lookup/types.ts';
import type {
  BoundaryData,
  BoundaryVersion,
  Day,
} from '#ks/lib/domain/boundaries/types.ts';
import type { BorderFeature, Coast } from '#ks/lib/domain/map/borders/types.ts';
import type {
  PolityCollection,
  PolityFeature,
} from '#ks/lib/domain/map/types.ts';

import { citedSources } from '#ks/lib/domain/boundaries/model.mts';
import { borderLines } from '#ks/lib/domain/map/borders/borders.mts';
import { areaVersions, polityVersions } from '#ks/lib/domain/map/coverage.mts';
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
 * Every Boundary version as one feature, and one label point per name row of a version. Each feature
 * has `validFrom` and `validTo`, so the Map date filter applies. An area has `kind: 'area'` and its
 * label has `kind: 'area-label'`, so the colony layer draws neither, and a click and a Pin still find
 * it (#1662 plan D7).
 */
export const polityCollection = (data: BoundaryData): PolityCollection => ({
  features: [
    ...data.boundaries.map((version): PolityFeature => ({
      geometry: version.geometry,
      properties: {
        confidence: version.confidence,
        contested: version.contested,
        kind: version.level === 'area' ? 'area' : 'boundary',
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
            kind: version.level === 'area' ? 'area-label' : 'label',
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
 * The `names`, `parents` and `types` members hold the whole lists of the data, so a click can show the
 * parents of a Polity. The map draws no shape and no label for a Polity with no Boundary version.
 */
export const boundaryFile = (
  data: BoundaryData,
  coast: Coast
): {
  features: (BorderFeature | PolityFeature)[];
  type: 'FeatureCollection';
} & Pick<BoundaryData, 'names' | 'parents' | 'sources' | 'types'> => {
  const { features, type } = polityCollection(data);

  return {
    features: [
      ...features,
      ...borderLines(polityVersions(data), coast),
      ...borderLines(areaVersions(data), coast, 'area-border'),
    ],
    names: data.names,
    parents: data.parents,
    sources: citedSources(data),
    type,
    types: data.types,
  };
};

/**
 * The lookup that `politiesAt` and `politiesOver` read, from the file of `boundaryFile`. The
 * boundaries come from the boundary features; the names, parents and types come from the members.
 */
export const lookupOf = ({
  features,
  names,
  parents,
  types,
}: Pick<BoundaryData, 'names' | 'parents' | 'types'> &
  PolityCollection): PolityLookup => ({
  boundaries: features
    .filter(({ properties }) =>
      ['area', 'boundary'].includes(String(properties.kind))
    )
    .map(({ geometry, properties }) => ({
      geometry: geometry as BoundaryVersion['geometry'],
      polity: String(properties.polity),
      validFrom: properties.validFrom as Day,
      validTo: properties.validTo as Day | null,
    })),
  names,
  parents,
  types,
});
