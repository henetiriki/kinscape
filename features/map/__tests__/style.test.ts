import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import type { Layer } from '@ks/features/map/types';

import { colour, map } from '@ks/design/tokens.generated.ts';
import { areaLayer } from '@ks/features/map/layers/areas';
import { districtLayer } from '@ks/features/map/layers/districts';
import { halosLayer } from '@ks/features/map/layers/halos';
import { pinsLayer } from '@ks/features/map/layers/pins';
import { polityLayer } from '@ks/features/map/layers/polities';
import {
  BASEMAP_IMAGES,
  buildStyle,
  imagesOf,
  isDrawn,
} from '@ks/features/map/style';
import { asDay } from '@ks/lib/domain/boundaries/model.mts';

const POLITY_IDS = [
  'polity-borders',
  'polity-borders-low',
  'polity-fills',
  'polity-hatch',
  'polity-labels',
];

const POLITY_ORDER = [
  'polity-fills',
  'polity-hatch',
  'polity-borders',
  'polity-borders-low',
  'polity-labels',
];

describe('buildStyle', () => {
  const layers = (day: number, show: boolean) =>
    new Map(
      buildStyle(asDay(day), [polityLayer], {
        [polityLayer.id]: show,
      }).layers.map(layer => [layer.id, layer])
    );
  const polityFillColour = () =>
    (
      layers(0, true).get('polity-fills') as unknown as {
        paint: { 'fill-color': unknown[] };
      }
    ).paint['fill-color'];

  it('builds the same style as before the Layer contract', () => {
    expect(buildStyle(asDay(7), [polityLayer])).toMatchSnapshot();
  });

  it('draws the sea, land, coast and rivers from local files', () => {
    const style = buildStyle(asDay(0), [polityLayer]);

    expect(style.glyphs).toBe('/glyphs/{fontstack}/{range}.pbf');
    expect((style.sources.land as { data: string }).data).toBe(
      '/map/land.geojson'
    );
    expect((style.sources.polities as { data: string }).data).toBe(
      '/map/polities.geojson'
    );
    expect(style.layers.map(layer => layer.id)).toEqual([
      'background',
      'land',
      'polity-fills',
      'polity-hatch',
      'land-texture',
      'rivers',
      'coastline',
      'polity-borders',
      'polity-borders-low',
      'polity-labels',
    ]);
  });

  it('shows or hides all polity layers together', () => {
    for (const [show, expected] of [
      [true, 'visible'],
      [false, 'none'],
    ] as const) {
      const built = layers(7, show);

      for (const id of POLITY_IDS) {
        expect(built.get(id)).toMatchObject({
          filter: polityLayer.filters(asDay(7))[id],
          layout: { visibility: expected },
        });
      }
    }
  });

  it('places a layer ahead of its `before` layer or at the end, and strips `before`', () => {
    const extra = (id: string, before?: string | string[]): Layer => ({
      description: 'd',
      filters: () => ({}),
      group: 'boundaries',
      id,
      label: id,
      layers: [{ before, id, source: 'x', type: 'fill' }],
      sources: { x: { data: '/x.geojson', type: 'geojson' } },
    });
    const style = buildStyle(asDay(0), [
      extra('first', 'land'),
      extra('last'),
      extra('stale', 'missing'),
      extra('listed', ['missing', 'rivers', 'land']),
      extra('none-listed', ['missing', 'absent']),
    ]);

    expect(style.layers.map(layer => layer.id)).toEqual([
      'background',
      'first',
      'land',
      'land-texture',
      'listed',
      'rivers',
      'coastline',
      'last',
      'stale',
      'none-listed',
    ]);
    expect(style.layers.some(layer => 'before' in layer)).toBe(false);
    // A drawing layer without a filter gets no `filter` key, which MapLibre would reject.
    expect(style.layers.some(layer => 'filter' in layer && !layer.filter)).toBe(
      false
    );
  });

  // EXP-02
  it('draws the halos before the selection ring, and hides them with the Pins row', () => {
    const at = (visible: Record<string, boolean>) => {
      const pins = pinsLayer([]);

      return buildStyle(asDay(0), [pins, halosLayer(pins.single)], visible)
        .layers;
    };

    expect(at({}).map(layer => layer.id)).toEqual([
      'background',
      'land',
      'land-texture',
      'rivers',
      'coastline',
      'pins-uncertainty',
      'pins-halo',
      'pins-inferred-halo',
      'pins-selected',
      'pins-inferred',
      'pins',
    ]);

    const visibility = (visible: Record<string, boolean>) =>
      Object.fromEntries(
        at(visible).map(layer => [layer.id, layer.layout?.visibility])
      );

    expect(visibility({ halos: false })).toMatchObject({
      pins: 'visible',
      'pins-uncertainty': 'none',
    });
    expect(visibility({ pins: false })).toMatchObject({
      pins: 'none',
      'pins-uncertainty': 'none',
    });
  });

  // BND-10: the tint under the colony fills, the line and label under the colony borders.
  it('draws the areas among the colony layers, and hides each without the other', () => {
    const at = (visible: Record<string, boolean>) =>
      buildStyle(asDay(0), [polityLayer, areaLayer], visible).layers;
    const shown = (visible: Record<string, boolean>) =>
      at(visible)
        .filter(layer => layer.layout?.visibility === 'visible')
        .map(layer => layer.id)
        .filter(id => id.startsWith('area-') || id.startsWith('polity-'));

    expect(
      at({})
        .map(layer => layer.id)
        .filter(id => id.startsWith('area-') || id.startsWith('polity-'))
    ).toEqual([
      'area-fills',
      'polity-fills',
      'polity-hatch',
      'area-lines',
      'area-labels',
      'polity-borders',
      'polity-borders-low',
      'polity-labels',
    ]);
    expect(shown({ [areaLayer.id]: false })).toEqual(POLITY_ORDER);
    expect(shown({ [polityLayer.id]: false })).toEqual([
      'area-fills',
      'area-lines',
      'area-labels',
    ]);
  });

  // BND-05, MAP-05: the district lines lie over the tints and under the area lines and the colony borders.
  describe('with the districts', () => {
    const districts = districtLayer([]);
    const at = (visible: Record<string, boolean>) =>
      buildStyle(asDay(0), [polityLayer, districts, areaLayer], visible).layers;
    const ids = (visible: Record<string, boolean>, state?: string) =>
      at(visible)
        .filter(
          layer => state === undefined || layer.layout?.visibility === state
        )
        .map(layer => layer.id)
        .filter(id => id.startsWith('district-'));

    it('places the district lines after the land texture and before the area lines', () => {
      const all = at({}).map(layer => layer.id);

      expect(all.indexOf('district-lines')).toBeGreaterThan(
        all.indexOf('polity-hatch')
      );
      expect(all.indexOf('district-lines-shared-low')).toBeLessThan(
        all.indexOf('area-lines')
      );
      expect(all.indexOf('area-labels')).toBeLessThan(
        all.indexOf('polity-borders')
      );
    });

    // MAP-05: the order of the six layers, from the bottom to the top.
    it('stacks the district lines, area lines, district names, area names, colony borders and colony names', () => {
      const all = at({}).map(layer => layer.id);
      const six = [
        'district-lines',
        'area-lines',
        'district-labels',
        'area-labels',
        'polity-borders',
        'polity-labels',
      ];

      expect(all.filter(id => six.includes(id))).toEqual(six);
    });

    // MAP-06
    it('keeps the order of the areas when there are no districts', () => {
      const all = buildStyle(asDay(0), [polityLayer, areaLayer]).layers.map(
        layer => layer.id
      );

      expect(all.indexOf('area-lines')).toBeLessThan(
        all.indexOf('polity-borders')
      );
      expect(all.indexOf('area-lines')).toBeGreaterThan(
        all.indexOf('polity-hatch')
      );
    });

    // MAP-05: with the row off, the map draws the layers of a style that has no district layer.
    it('draws the same layers, in the same order, as a style with no districts while the row is off', () => {
      const drawn = (list: ReturnType<typeof at>) =>
        list
          .filter(layer => layer.layout?.visibility !== 'none')
          .map(layer => layer.id);
      const without = buildStyle(asDay(0), [polityLayer, areaLayer]).layers;

      expect(drawn(at({ [districts.id]: false }))).toEqual(drawn(without));
      expect(drawn(at({}))).not.toEqual(drawn(without));
    });

    it('hides each district line while the row is off', () => {
      expect(ids({ [districts.id]: false }, 'visible')).toEqual([]);
    });

    // MAP-05
    it('hides the district names with the row, and shows them with "Polities" off', () => {
      expect(ids({ [districts.id]: false }, 'visible')).not.toContain(
        'district-labels'
      );
      expect(ids({}, 'visible')).toContain('district-labels');
      expect(ids({ [polityLayer.id]: false }, 'visible')).toContain(
        'district-labels'
      );
    });

    // MAP-05
    it('draws the shared lines only while "Polities" is off', () => {
      expect(ids({}, 'visible')).toEqual([
        'district-lines',
        'district-lines-low',
        'district-labels',
      ]);
      expect(ids({ [polityLayer.id]: false }, 'visible')).toEqual([
        'district-lines',
        'district-lines-low',
        'district-lines-shared',
        'district-lines-shared-low',
        'district-labels',
      ]);
    });

    it('draws no shared line with "Polities" off and "Districts" off', () => {
      expect(
        ids({ [districts.id]: false, [polityLayer.id]: false }, 'visible')
      ).toEqual([]);
    });

    it('keeps `hiddenBy` out of the style', () => {
      expect(JSON.stringify(at({}))).not.toContain('hiddenBy');
    });
  });

  // NFR-02: the map loads each label font from a local file.
  it('holds the glyph files of each label font', () => {
    const fonts = [polityLayer, areaLayer, districtLayer([])]
      .flatMap(layer => layer.layers)
      .flatMap(layer =>
        layer.type === 'symbol' ? (layer.layout?.['text-font'] as string[]) : []
      );

    expect(fonts).toContain('Public Sans Italic');
    for (const font of fonts) {
      for (const range of ['0-255', '256-511']) {
        expect(existsSync(`public/glyphs/${font}/${range}.pbf`), font).toBe(
          true
        );
      }
    }
  });

  // MAP-02
  it('draws the texture on the land, after the polity fills, and keeps it with "Polities" off', () => {
    const off = layers(0, false).get('land-texture');

    expect(off).toMatchObject({
      paint: {
        'fill-opacity': map.texture.opacity,
        'fill-pattern': 'land-texture',
      },
      source: 'land',
      type: 'fill',
    });
    expect(off?.layout?.visibility).toBeUndefined();
    expect(BASEMAP_IMAGES['land-texture']).toBe('/map/land-texture.png');
  });

  // NFR-02
  it('names the image of each basemap layer that draws from a source', () => {
    expect(imagesOf('land')).toEqual(['land-texture']);
    expect(imagesOf('rivers')).toEqual([]);
    expect(imagesOf('none')).toEqual([]);
  });

  it('labels in Public Sans SemiBold', () => {
    expect(layers(0, true).get('polity-labels')).toMatchObject({
      layout: { 'text-font': ['Public Sans SemiBold'] },
    });
  });

  // DM.2: the land fill and the label halo both follow map.land.
  it('reads the land colour and label halo from map.land', () => {
    const built = layers(0, true);

    expect(built.get('land')).toMatchObject({
      paint: { 'fill-color': map.land },
    });
    expect(built.get('polity-labels')).toMatchObject({
      paint: { 'text-halo-color': map.land },
    });
  });

  it('reads the sea, coast, river and border values from the tokens', () => {
    const built = layers(0, true);

    expect(built.get('background')).toMatchObject({
      paint: { 'background-color': map.sea },
    });
    expect(built.get('coastline')).toMatchObject({
      paint: { 'line-color': map.coastline.colour },
    });
    expect(built.get('rivers')).toMatchObject({
      paint: { 'line-color': map.river.colour },
    });
    expect(built.get('polity-borders-low')).toMatchObject({
      paint: {
        'line-color': map.border.colour,
        'line-dasharray': [4, 2.6],
      },
    });
  });

  it('tints each polity from map.polity, with the default as the fallback', () => {
    const { default: fallback, ...tints } = map.polity;

    expect(polityFillColour()).toEqual([
      'match',
      ['get', 'polity'],
      ...Object.entries(tints).flat(),
      fallback,
    ]);
  });

  // BND-01
  it.each([
    ['cape-colony', '#d3dcc4'],
    ['cape-of-good-hope', '#d3dcc4'],
    ['natal', '#dcd3bd'],
    ['orange-free-state', '#e3d2b2'],
    ['queen-adelaide-province', '#dcd3bd'],
    ['transvaal', '#d9cfba'],
  ])('tints %s %s, as the Map board does', (polity, tint) => {
    const match = polityFillColour();

    expect(match[match.indexOf(polity) + 1]).toBe(tint);
  });
});

describe('isDrawn', () => {
  it('is false when the layer or its parent is unchecked, and true otherwise', () => {
    const child = { id: 'child', parent: 'parent' };

    expect(isDrawn(child, {})).toBe(true);
    expect(isDrawn(child, { child: false })).toBe(false);
    expect(isDrawn(child, { parent: false })).toBe(false);
    expect(isDrawn({ id: 'alone' }, { parent: false })).toBe(true);
  });

  // MAP-05
  it('draws a part with `hiddenBy` only while that row is unchecked', () => {
    const part = { hiddenBy: 'other' };

    expect(isDrawn({ id: 'row' }, {}, part)).toBe(false);
    expect(isDrawn({ id: 'row' }, { other: true }, part)).toBe(false);
    expect(isDrawn({ id: 'row' }, { other: false }, part)).toBe(true);
    expect(isDrawn({ id: 'row' }, { other: false, row: false }, part)).toBe(
      false
    );
    expect(isDrawn({ id: 'row' }, {}, {})).toBe(true);
  });
});

describe('map tokens', () => {
  // The selected point and the changed border follow the brand colour.
  it('resolves map.selected to the brand colour', () => {
    expect(map.selected.colour).toBe(colour.brand);
    expect(map.changed.colour).toBe(colour.brand);
  });
});
