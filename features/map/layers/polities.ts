// The page passes `polityLayer` to the client map; its `filters` is a function.
'use client';

import type { ExpressionSpecification } from 'maplibre-gl';

import type { Layer } from '@ks/features/map/types';

import { map } from '@ks/design/tokens.generated.ts';
import { dateFilter } from '@ks/features/map/filter';
import { BOUNDARY_FILE, LABEL_FONT } from '@ks/lib/domain/map/early.mts';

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

/** The id of the image of the hatch of a contested area. */
export const HATCH_IMAGE = 'hatch-contested';

const NAME: ExpressionSpecification = ['upcase', ['get', 'name']];
const CONTESTED = ['has', 'other'] as ExpressionSpecification;

// The second line is smaller, in italics and in its own colour; the first line keeps the label
// style. `format` is the only way to style one line of a MapLibre label.
const SECOND_LINE = {
  'font-scale': map['contested-label'].size / map['polity-label'].size,
  'text-color': map['contested-label'].colour,
  'text-font': ['literal', ['Public Sans Italic']] as ExpressionSpecification,
};

const LABEL_TEXT: ExpressionSpecification = [
  'case',
  CONTESTED,
  [
    'format',
    NAME,
    {},
    '\n',
    {},
    ['concat', 'contested · ', ['get', 'other']],
    SECOND_LINE,
  ],
  NAME,
];

/** The "Polities" row: the fills, borders and labels the Map date filters. */
export const polityLayer: Layer = {
  description: 'Colonies, republics, provinces, homelands',
  filters: day => ({
    'polity-borders': dateFilter(day, 'border', ['!', LOW_CONFIDENCE]),
    'polity-borders-low': dateFilter(day, 'border', LOW_CONFIDENCE),
    'polity-fills': dateFilter(day, 'boundary'),
    'polity-hatch': dateFilter(day, 'hatch'),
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
      before: 'land-texture',
      id: 'polity-hatch',
      paint: { 'fill-pattern': HATCH_IMAGE },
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
        'text-field': LABEL_TEXT,
        'text-font': [LABEL_FONT],
        'text-letter-spacing': map['polity-label'].tracking,
        'text-max-width': [
          'case',
          CONTESTED,
          map['contested-label']['max-width'],
          map['polity-label']['max-width'],
        ],
        'text-size': map['polity-label'].size,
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
  patterns: { [HATCH_IMAGE]: map.hatch },
  sources: {
    [POLITIES_SOURCE]: { data: BOUNDARY_FILE, type: 'geojson' },
  },
};
