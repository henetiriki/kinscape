// The page passes `halosLayer` to the client map; its `filters` is a function.
'use client';

import type { ExpressionSpecification } from 'maplibre-gl';

import type { Layer, Single } from '@ks/features/map/types';
import type { HaloStep } from '@ks/lib/domain/pins/types.ts';

import { map } from '@ks/design/tokens.generated.ts';
import { spanFilter } from '@ks/features/map/filter';
import { PINS_LAYER_ID } from '@ks/features/map/layers/pins';

// Every colour and size comes from `map['pin-halo']` of design/tokens.generated.ts.
const RADIUS: Record<HaloStep, number> = map['pin-halo'].radius;

const HALOS_LAYER_ID = 'halos';

/**
 * The "Uncertainty halos" row (EXP-02): a soft circle under each uncertain Pin. It draws from the
 * `pins` source, so the Map date only changes its filter and it sends no request (NFR-01). It sits
 * before the selection ring, so the ring and the symbols draw over it. The Pins row also hides it.
 * `single` is the Place filter of the Pins layer: a Pin in a group has no halo (EXP-08).
 */
export const halosLayer = (single: Single): Layer => ({
  description: 'Larger when a date is less sure',
  filters: (day, _open, zoom) => ({
    'pins-uncertainty': [
      'all',
      spanFilter(day),
      single(day, zoom),
      ['has', 'step'],
    ],
  }),
  group: 'pins',
  id: HALOS_LAYER_ID,
  label: 'Uncertainty halos',
  layers: [
    {
      before: 'pins-halo',
      id: 'pins-uncertainty',
      paint: {
        'circle-blur': map['pin-halo'].blur,
        'circle-color': map['pin-halo'].colour,
        'circle-opacity': map['pin-halo'].opacity,
        // The spread has no fixed length, which the tuple type of an expression can't express.
        'circle-radius': [
          'match',
          ['get', 'step'],
          ...Object.entries(RADIUS).flat(),
          RADIUS.far,
        ] as unknown as ExpressionSpecification,
      },
      source: 'pins',
      type: 'circle',
    },
  ],
  parent: PINS_LAYER_ID,
  sources: {},
});
