// The page passes `districtLayer` to the client map; its `filters` is a function.
'use client';

import type { ExpressionSpecification } from 'maplibre-gl';

import type { Layer } from '@ks/features/map/types';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

import { map } from '@ks/design/tokens.generated.ts';
import { dateFilter } from '@ks/features/map/filter';
import { OFF_POINT } from '@ks/features/map/layers/areas';
import { POLITIES_SOURCE, polityLayer } from '@ks/features/map/layers/polities';
import { districtCount } from '@ks/lib/domain/map/districts.mts';
import { LABEL_FONT } from '@ks/lib/domain/map/early.mts';

/** The id of the "Districts" row in the `visible` record. */
export const DISTRICT_ROW = 'district-lines';

const LOW_CONFIDENCE: ExpressionSpecification = [
  '==',
  ['get', 'confidence'],
  'low',
];
const SHARED: ExpressionSpecification = ['==', ['get', 'shared'], true];

const lineOf = (
  id: string,
  options: { dashed?: true; shared?: true } = {}
): Layer['layers'][number] => ({
  before: 'polity-borders',
  ...(options.shared && { hiddenBy: polityLayer.id }),
  id,
  paint: {
    'line-color': map.district.colour,
    ...(options.dashed && {
      'line-dasharray': [map.border['dash-on'], map.border['dash-off']],
    }),
    'line-width': map.district.width,
  },
  source: POLITIES_SOURCE,
  type: 'line',
});

/** The text under the "Districts" row: how many districts the Map date holds. */
const describe = (districts: readonly Validity[]) => (day: Day) => {
  const count = districtCount(districts, day);

  if (count === 0) return 'No districts on this date';

  return `${count} ${count === 1 ? 'district' : 'districts'} on this date`;
};

/**
 * The "Districts" row: the district lines on the Map date, solid for high confidence and dashed for
 * low, and the district names from zoom 6. It reads the source of "Polities". A shared line lies on a polity border, so it draws only
 * while "Polities" is off and each district keeps a closed outline (MAP-05). The row starts off.
 */
export const districtLayer = (districts: readonly Validity[]): Layer => ({
  description: describe(districts),
  filters: day => ({
    'district-labels': dateFilter(day, 'district-label'),
    'district-lines': dateFilter(
      day,
      'district-border',
      ['!', SHARED],
      ['!', LOW_CONFIDENCE]
    ),
    'district-lines-low': dateFilter(
      day,
      'district-border',
      ['!', SHARED],
      LOW_CONFIDENCE
    ),
    'district-lines-shared': dateFilter(day, 'district-border', SHARED, [
      '!',
      LOW_CONFIDENCE,
    ]),
    'district-lines-shared-low': dateFilter(
      day,
      'district-border',
      SHARED,
      LOW_CONFIDENCE
    ),
  }),
  group: 'boundaries',
  id: DISTRICT_ROW,
  label: 'Districts',
  layers: [
    lineOf('district-lines'),
    lineOf('district-lines-low', { dashed: true }),
    lineOf('district-lines-shared', { shared: true }),
    lineOf('district-lines-shared-low', { dashed: true, shared: true }),
    {
      // Under the colony borders, so MapLibre places a colony name and an area name before it.
      before: 'polity-borders',
      id: 'district-labels',
      layout: {
        ...OFF_POINT,
        'text-field': ['get', 'name'],
        'text-font': [LABEL_FONT],
        'text-size': map['district-label'].size,
      },
      minzoom: map['district-label']['zoom-min'],
      paint: {
        'text-color': map['district-label'].colour,
        'text-halo-color': map['label-halo'].colour,
        'text-halo-width': map['label-halo'].width,
      },
      source: POLITIES_SOURCE,
      type: 'symbol',
    },
  ],
  sources: {},
  startsOff: true,
});
