// The page passes `areaLayer` to the client map; its `filters` is a function.
'use client';

import type { SymbolLayerSpecification } from 'maplibre-gl';

import type { Layer } from '@ks/features/map/types';

import { map } from '@ks/design/tokens.generated.ts';
import { dateFilter } from '@ks/features/map/filter';
import { POLITIES_SOURCE } from '@ks/features/map/layers/polities';

/**
 * The layout keys of a name that moves above or below its point when another name takes it. The area
 * and district names share them.
 */
export const OFF_POINT = {
  'text-radial-offset': map.area['label-offset'],
  'text-variable-anchor': ['center', 'top', 'bottom'],
} as const satisfies NonNullable<SymbolLayerSpecification['layout']>;

/**
 * The "African polities" row: the tint, the dotted line and the italic label of each approximate area
 * on the Map date. It reads the source of "Polities", so the areas stay while that row is off. The tint
 * lies under the colony fills; the line and the label lie over them and under the colony borders.
 */
export const areaLayer: Layer = {
  description: 'Approximate areas on the Map date.',
  filters: day => ({
    'area-fills': dateFilter(day, 'area'),
    'area-labels': dateFilter(day, 'area-label'),
    'area-lines': dateFilter(day, 'area-border'),
  }),
  group: 'boundaries',
  id: 'area-fills',
  label: 'African polities',
  layers: [
    {
      before: 'polity-fills',
      id: 'area-fills',
      paint: { 'fill-color': map.area.fill },
      source: POLITIES_SOURCE,
      type: 'fill',
    },
    {
      // Over the district lines and under the district names, which MapLibre places after the area names.
      before: ['district-labels', 'polity-borders'],
      id: 'area-lines',
      layout: { 'line-cap': 'round' },
      paint: {
        'line-color': map.area.colour,
        // A dash of no length with a round cap is a dot. `map.area` holds no dash length, and a literal is no map token.
        'line-dasharray': [Number.EPSILON, map.area['dot-gap']],
        'line-width': map.area.width,
      },
      source: POLITIES_SOURCE,
      type: 'line',
    },
    {
      before: 'polity-borders',
      id: 'area-labels',
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Public Sans Italic'],
        // Two areas of one shape want one point. The second name then moves above or below it.
        'text-letter-spacing': map['context-label'].tracking,
        ...OFF_POINT,
        'text-max-width': map.area['max-width'],
        'text-size': map['context-label'].size,
        'text-transform': 'uppercase',
      },
      paint: {
        'text-color': map.area.label,
        'text-halo-color': map['label-halo'].colour,
        'text-halo-width': map['label-halo'].width,
      },
      source: POLITIES_SOURCE,
      type: 'symbol',
    },
  ],
  sources: {},
};
