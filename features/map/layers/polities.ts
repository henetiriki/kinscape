// The page passes `polityLayer` to the client map; its `filters` is a function.
'use client';

import type { ExpressionSpecification } from 'maplibre-gl';

import type { Layer } from '@ks/features/map/types';

import { map } from '@ks/design/tokens.generated.ts';
import { dateFilter } from '@ks/features/map/filter';

// Every colour and width comes from the `map` export of design/tokens.generated.ts.
const { default: FALLBACK_FILL, ...FILLS } = map.polity;

const LOW_CONFIDENCE: ExpressionSpecification = [
  '==',
  ['get', 'confidence'],
  'low',
];

// The spread has no fixed length, which the tuple type of an expression can't express.
const fillColour = [
  'match',
  ['get', 'polity'],
  ...Object.entries(FILLS).flat(),
  FALLBACK_FILL,
] as unknown as ExpressionSpecification;

/** The id of the source that holds every Boundary version and label. The point lookup reads it. */
export const POLITIES_SOURCE = 'polities';

/** The "Polities" row: the fills, borders and labels the Map date filters. */
export const polityLayer: Layer = {
  description: 'Fills, borders and names of the Polities on the Map date.',
  filters: day => ({
    'polity-borders': dateFilter(day, 'boundary', ['!', LOW_CONFIDENCE]),
    'polity-borders-low': dateFilter(day, 'boundary', LOW_CONFIDENCE),
    'polity-fills': dateFilter(day, 'boundary'),
    'polity-labels': dateFilter(day, 'label'),
  }),
  group: 'boundaries',
  id: 'polity-borders',
  label: 'Polities',
  layers: [
    {
      before: 'land-texture',
      id: 'polity-fills',
      paint: { 'fill-color': fillColour },
      source: POLITIES_SOURCE,
      type: 'fill',
    },
    {
      id: 'polity-borders',
      paint: {
        'line-color': map.border.colour,
        'line-width': map.border.width,
      },
      source: POLITIES_SOURCE,
      type: 'line',
    },
    {
      id: 'polity-borders-low',
      paint: {
        'line-color': map.border.colour,
        'line-dasharray': [map.border['dash-on'], map.border['dash-off']],
        'line-width': map.border.width,
      },
      source: POLITIES_SOURCE,
      type: 'line',
    },
    {
      id: 'polity-labels',
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Public Sans SemiBold'],
        'text-letter-spacing': map['polity-label'].tracking,
        'text-max-width': map['polity-label']['max-width'],
        'text-size': map['polity-label'].size,
        'text-transform': 'uppercase',
      },
      paint: {
        'text-color': map['polity-label'].colour,
        'text-halo-color': map['label-halo'].colour,
        'text-halo-width': map['label-halo'].width,
      },
      source: POLITIES_SOURCE,
      type: 'symbol',
    },
  ],
  sources: {
    [POLITIES_SOURCE]: { data: '/map/polities.geojson', type: 'geojson' },
  },
};
