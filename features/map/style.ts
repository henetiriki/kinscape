import type {
  LayerSpecification,
  SourceSpecification,
  StyleSpecification,
} from 'maplibre-gl';

import type { Layer, LayerId } from '@ks/features/map/types';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';

import { map } from '@ks/design/tokens.generated.ts';

// Every colour and width comes from the `map` export of design/tokens.generated.ts.

/** The id of the tile image of the paper texture. */
const LAND_TEXTURE = 'land-texture';

/** The id of the source of the land shapes. */
const LAND = 'land';

const BASEMAP: LayerSpecification[] = [
  {
    id: 'background',
    paint: { 'background-color': map.sea },
    type: 'background',
  },
  {
    id: 'land',
    paint: { 'fill-color': map.land },
    source: LAND,
    type: 'fill',
  },
  // A basemap layer, not a `Layer`: the panel has no row for it, so "Polities" off keeps it.
  {
    id: 'land-texture',
    paint: {
      'fill-opacity': map.texture.opacity,
      'fill-pattern': LAND_TEXTURE,
    },
    source: LAND,
    type: 'fill',
  },
  {
    id: 'rivers',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': map.river.colour,
      'line-width': [
        'interpolate',
        ['linear'],
        ['zoom'],
        map.river['zoom-min'],
        map.river['width-min'],
        map.river['zoom-max'],
        map.river['width-max'],
      ],
    },
    source: 'rivers',
    type: 'line',
  },
  {
    id: 'coastline',
    paint: {
      'line-color': map.coastline.colour,
      'line-width': map.coastline.width,
    },
    source: 'coastline',
    type: 'line',
  },
];

/** The images that basemap layers name: the image id and the URL of its file. */
export const BASEMAP_IMAGES = {
  [LAND_TEXTURE]: '/map/land-texture.png',
} as const satisfies Record<string, string>;

/** The source of the layer that draws each basemap image. */
const IMAGE_SOURCES: Record<keyof typeof BASEMAP_IMAGES, string> = {
  [LAND_TEXTURE]: LAND,
};

/** The basemap images that the layers of the source `sourceId` draw. A failed source never asks for them. */
export const imagesOf = (sourceId: string): string[] =>
  Object.entries(IMAGE_SOURCES)
    .filter(([, source]) => source === sourceId)
    .map(([image]) => image);

/** Whether a basemap layer names the image `id`. */
export const isBasemapImage = (id: string): id is keyof typeof BASEMAP_IMAGES =>
  Object.hasOwn(BASEMAP_IMAGES, id);

/** Whether the map draws `layer`: its row and the row of its `parent` are not unchecked. */
export const isDrawn = (
  layer: Pick<Layer, 'id' | 'parent'>,
  visible: Partial<Record<LayerId, boolean>>
): boolean =>
  visible[layer.id] !== false &&
  (layer.parent === undefined || visible[layer.parent] !== false);

const sourcesOf = (layers: Layer[]): Record<string, SourceSpecification> => ({
  coastline: { data: '/map/coastline.geojson', type: 'geojson' },
  [LAND]: { data: '/map/land.geojson', type: 'geojson' },
  rivers: { data: '/map/rivers.geojson', type: 'geojson' },
  ...Object.assign({}, ...layers.map(layer => layer.sources)),
});

/** The ids of the sources whose data is a URL, and of the basemap images: the files that the first load fetches. */
export const loadParts = (layers: Layer[]): string[] => [
  ...Object.entries(sourcesOf(layers))
    .filter(
      ([, source]) =>
        source.type === 'geojson' && typeof source.data === 'string'
    )
    .map(([id]) => id),
  ...Object.keys(BASEMAP_IMAGES),
];

/** The map's style: the basemap and each layer's drawing layers, filtered to `day`. */
export const buildStyle = (
  day: Day,
  layers: Layer[],
  visible: Partial<Record<LayerId, boolean>> = {}
): StyleSpecification => {
  const stack = [...BASEMAP];

  for (const layerOfRow of layers) {
    const { filters, layers: drawing } = layerOfRow;
    const filter = filters(day);

    for (const { before, ...layer } of drawing) {
      const placed = {
        ...layer,
        ...(filter[layer.id] && { filter: filter[layer.id] }),
        layout: {
          ...layer.layout,
          visibility: isDrawn(layerOfRow, visible) ? 'visible' : 'none',
        },
      } as LayerSpecification;
      const at =
        before === undefined ? -1 : stack.findIndex(l => l.id === before);

      if (at === -1) stack.push(placed);
      else stack.splice(at, 0, placed);
    }
  }

  return {
    glyphs: '/glyphs/{fontstack}/{range}.pbf',
    layers: stack,
    sources: sourcesOf(layers),
    version: 8,
  };
};
