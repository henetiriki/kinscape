import polylabel from 'polylabel';

import type { PolityLookup } from '#ks/lib/domain/boundaries/lookup/types.ts';
import type {
  BoundaryData,
  BoundaryVersion,
  Day,
} from '#ks/lib/domain/boundaries/types.ts';
import type { BorderFeature, Coast } from '#ks/lib/domain/map/borders/types.ts';
import type {
  ContestedArea,
  PolityCollection,
  PolityFeature,
} from '#ks/lib/domain/map/types.ts';

import { citedSources } from '#ks/lib/domain/boundaries/model.mts';
import { borderLines } from '#ks/lib/domain/map/borders/borders.mts';
import { contestedAreas } from '#ks/lib/domain/map/contested.mts';
import {
  areaVersions,
  districtVersions,
  polityVersions,
} from '#ks/lib/domain/map/coverage.mts';
import { common, overlaps } from '#ks/lib/domain/validity/validity.mts';

/** The `kind` of the shape and of the label point of each level of a Boundary version. */
const KINDS: Record<
  BoundaryVersion['level'],
  { label: string; shape: string }
> = {
  area: { label: 'area-label', shape: 'area' },
  district: { label: 'district-label', shape: 'district' },
  polity: { label: 'label', shape: 'boundary' },
};

const SHAPE_KINDS = new Set(Object.values(KINDS).map(({ shape }) => shape));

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
 * The hatch of a contested area, and its labels. The hatch has `kind: 'hatch'`, so the map draws
 * the stripes once for the area. A label has the name of the claim that started first, the name of
 * the second in `other`, and the point of the first claim. There is one label for each overlap of
 * a name row of the first claim, a name row of the second and the days of the area.
 */
const contestedFeatures = (
  { geometry, validFrom, validTo, versions: [first, second] }: ContestedArea,
  names: BoundaryData['names']
): PolityFeature[] => {
  const rowsOf = ({ polity }: BoundaryVersion) =>
    names.filter(row => row.polity === polity);
  const labels = rowsOf(first).flatMap(row =>
    rowsOf(second).flatMap((other): PolityFeature[] => {
      // `common` only narrows a span, so a result with no day stays empty.
      const shared = common(common({ validFrom, validTo }, row), other);

      return overlaps(shared, shared)
        ? [
            {
              geometry: { coordinates: labelPoint(first), type: 'Point' },
              properties: {
                kind: 'label',
                name: row.name,
                other: other.name,
                polity: first.polity,
                validFrom: shared.validFrom,
                validTo: shared.validTo,
              },
              type: 'Feature',
            },
          ]
        : [];
    })
  );

  return [
    {
      geometry,
      properties: { kind: 'hatch', polity: first.polity, validFrom, validTo },
      type: 'Feature',
    },
    ...labels,
  ];
};

/** A feature for each Boundary version, and a label point for each name row of a version that is no claim of a contested area. */
const versionFeatures = (
  data: BoundaryData,
  claims: Set<BoundaryVersion>
): PolityFeature[] => [
  ...data.boundaries.map((version): PolityFeature => ({
    geometry: version.geometry,
    properties: {
      confidence: version.confidence,
      contested: version.contested,
      endKind: version.endKind,
      kind: KINDS[version.level].shape,
      polity: version.polity,
      startKind: version.startKind,
      validFrom: version.validFrom,
      validTo: version.validTo,
    },
    type: 'Feature',
  })),
  ...data.names.flatMap((row): PolityFeature[] =>
    data.boundaries
      .filter(
        version =>
          version.polity === row.polity &&
          !claims.has(version) &&
          overlaps(version, row)
      )
      .map((version): PolityFeature => ({
        geometry: { coordinates: labelPoint(version), type: 'Point' },
        properties: {
          kind: KINDS[version.level].label,
          name: row.name,
          polity: row.polity,
          ...common(row, version),
        },
        type: 'Feature',
      }))
  ),
];

/**
 * Every Boundary version as one feature, and one label point per name row of a version. Each feature
 * has `validFrom` and `validTo`, so the Map date filter applies. An area has `kind: 'area'` and its
 * label has `kind: 'area-label'`, so the colony layer draws neither, and a click and a Pin still find
 * it (#1662 plan D7). A contested area also has one `hatch` feature and one label for both claims
 * (`contestedFeatures`), and its versions have no label of their own.
 */
export const polityCollection = (data: BoundaryData): PolityCollection => {
  const areas = contestedAreas(data.boundaries);

  return {
    features: [
      ...versionFeatures(
        data,
        new Set(areas.flatMap(({ versions }) => versions))
      ),
      ...areas.flatMap(area => contestedFeatures(area, data.names)),
    ],
    type: 'FeatureCollection',
  };
};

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
      ...borderLines(
        districtVersions(data),
        coast,
        'district-border',
        polityVersions(data)
      ),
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
    .filter(({ properties }) => SHAPE_KINDS.has(String(properties.kind)))
    .map(({ geometry, properties }) => ({
      contested: properties.contested === true,
      geometry: geometry as BoundaryVersion['geometry'],
      polity: String(properties.polity),
      validFrom: properties.validFrom as Day,
      validTo: properties.validTo as Day | null,
    })),
  names,
  parents,
  types,
});
