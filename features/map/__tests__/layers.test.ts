import type { Feature } from 'geojson';
import type { ComponentProps, ReactElement } from 'react';

import {
  createExpression,
  featureFilter,
} from '@maplibre/maplibre-gl-style-spec';
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

import type { OceanGroup } from '@ks/features/map/components/CountMarker';
import type { PlaceMarker } from '@ks/features/map/components/PlaceMarker';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type {
  MapPin,
  ShownPin,
  UnmappedPin,
} from '@ks/lib/domain/pins/types.ts';

import { map } from '@ks/design/tokens.generated.ts';
import { asEvaluated } from '@ks/features/map/__tests__/as-evaluated';
import { dateFilter } from '@ks/features/map/filter';
import { areaLayer } from '@ks/features/map/layers/areas';
import { DISTRICT_ROW, districtLayer } from '@ks/features/map/layers/districts';
import { halosLayer } from '@ks/features/map/layers/halos';
import {
  OCEAN_ID,
  PINS_LAYER_ID,
  pinsLayer,
} from '@ks/features/map/layers/pins';
import { polityLayer } from '@ks/features/map/layers/polities';
import { PINS_GROUP } from '@ks/lib/design/samples.mts';
import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { OCEAN_POINT } from '@ks/lib/domain/map/view.mts';
import { EVENT_WINDOW_YEARS, shownDays } from '@ks/lib/domain/pins/shown.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';
import { EVENT_ORDER, EVENT_PATHS } from '@ks/lib/ui/EventGlyph';

/** A zoom at which the Pins of the tests, which are far apart or at one Place, do not overlap. */
const ZOOM = 5;

/** The Place filter of a layer that has no single Place. */
const NO_SINGLE = ['in', ['get', 'place'], ['literal', []]];

// EXP-02, NFR-01
describe('halosLayer', () => {
  const dated = (
    qualifier: MapPin['qualifier'],
    date1: string,
    eventType: MapPin['eventType'] = 'residence',
    longitude = 18.4,
    date2?: string
  ): ShownPin =>
    withShown({
      date1,
      ...(date2 && { date2 }),
      eventType,
      id: `pin-${date1}-${qualifier}` as MapPin['id'],
      latitude: -33.9,
      longitude,
      personId: 'person-1' as MapPin['personId'],
      placeId: `place-${date1}-${qualifier}` as MapPin['placeId'],
      qualifier,
      span: spanOf(fuzzyDateOf(qualifier, date1, date2), {}),
    });
  const featureOf = (pin: ShownPin): Feature =>
    (pinsLayer([pin]).sources.pins as { data: { features: Feature[] } }).data
      .features[0];
  // A Place that is always single, so only the span and the step decide.
  const halos = halosLayer(() => ['literal', true]);
  const haloShows = (pin: ShownPin, day: string) =>
    featureFilter(
      halos.filters(toDay(day))['pins-uncertainty'],
      'filter'
    ).filter({ zoom: 0 }, asEvaluated(featureOf(pin).properties));
  const evaluate = (expression: unknown, pin: ShownPin) => {
    const parsed = createExpression(expression, 'test');

    if (parsed.result !== 'success') {
      throw new Error('the expression does not parse');
    }

    return parsed.value.evaluate(
      { zoom: 0 },
      asEvaluated(featureOf(pin).properties)
    );
  };
  const radiusOf = (pin: ShownPin) =>
    evaluate(
      (halos.layers[0].paint as Record<string, unknown>)['circle-radius'],
      pin
    );
  const fadeOf = (pin: ShownPin) =>
    evaluate(
      (
        pinsLayer([pin]).layers.find(({ id }) => id === 'pins')!
          .paint as Record<string, unknown>
      )['icon-opacity'],
      pin
    );

  it('is the second row of the Pins group, under the Pins row', () => {
    expect(halos).toMatchObject({
      description: PINS_GROUP.rows[1].description,
      group: 'pins',
      id: PINS_GROUP.rows[1].id,
      label: PINS_GROUP.rows[1].label,
      parent: PINS_LAYER_ID,
      sources: {},
    });
  });

  it('draws one circle layer before the selection ring, from the pins source', () => {
    expect(halos.layers).toHaveLength(1);
    expect(halos.layers[0]).toMatchObject({
      before: 'pins-halo',
      id: 'pins-uncertainty',
      paint: {
        'circle-blur': map['pin-halo'].blur,
        'circle-color': map['pin-halo'].colour,
        'circle-opacity': map['pin-halo'].opacity,
      },
      source: 'pins',
      type: 'circle',
    });
  });

  it.each([
    { date1: '1850-03', label: 'MAR 1850', px: 16, qualifier: 'EXACT' },
    { date1: '1850', label: '1850', px: 22, qualifier: 'EXACT' },
    { date1: '1850', label: 'ABT 1850', px: 30, qualifier: 'ABT' },
    { date1: '1850', label: 'BEF 1850', px: 40, qualifier: 'BEF' },
    {
      date1: '1848',
      date2: '1852',
      label: 'BET 1848 AND 1852',
      px: 30,
      qualifier: 'BET',
    },
    {
      date1: '1840',
      date2: '1855',
      label: 'FROM 1840 TO 1855',
      px: 22,
      qualifier: 'FROM',
    },
  ] as const)(
    'gives $label the radius $px px and the fade',
    ({ date1, date2, px, qualifier }) => {
      const pin = dated(qualifier, date1, 'residence', 18.4, date2);

      expect(radiusOf(pin)).toBe(px);
      expect(fadeOf(pin)).toBe(map.pin['fuzzy-opacity']);
    }
  );

  // EXP-08
  it('draws no halo on a Pin of a group', () => {
    const pin = dated('ABT', '1850');
    const inGroup = halosLayer(() => ['literal', false]).filters(
      toDay('1850-06-01')
    )['pins-uncertainty'];

    expect(haloShows(pin, '1850-06-01')).toBe(true);
    expect(
      featureFilter(inGroup, 'filter').filter(
        { zoom: 0 },
        asEvaluated(featureOf(pin).properties)
      )
    ).toBe(false);
  });

  it('draws no halo on a sure Pin', () => {
    expect(haloShows(dated('EXACT', '1850-03-14'), '1850-03-14')).toBe(false);
  });

  it('draws no halo and no fade on FROM 1 JAN 1840 TO 31 DEC 1855', () => {
    const pin = dated('FROM', '1840-01-01', 'residence', 18.4, '1855-12-31');

    expect(featureOf(pin).properties).not.toHaveProperty('step');
    expect(haloShows(pin, '1850-06-01')).toBe(false);
    expect(fadeOf(pin)).toBe(map.pin.opacity);
  });

  it('shows the halo of ABT 1850 at 1848 and 1852, and not at 1847 or 1853', () => {
    const pin = dated('ABT', '1850');

    expect(haloShows(pin, '1848-01-01')).toBe(true);
    expect(haloShows(pin, '1852-12-31')).toBe(true);
    expect(haloShows(pin, '1847-12-31')).toBe(false);
    expect(haloShows(pin, '1853-01-01')).toBe(false);
  });

  it('shows the halo of a birth ABT 1850 through the Event window of 5 years', () => {
    const pin = dated('ABT', '1850', 'birth');

    expect(
      ['1843-01-01', '1857-12-31', '1858-01-01'].map(day => haloShows(pin, day))
    ).toEqual([true, true, false]);
  });

  it('draws a count marker and no halo on a Place with two Pins', () => {
    const birth = dated('ABT', '1850', 'birth');
    const residence = {
      ...dated('FROM', '1848', 'residence', 18.4, '1860'),
      placeId: birth.placeId,
    };
    const layer = pinsLayer([birth, residence]);
    const day = toDay('1850-06-01');

    expect(layer.single(day, ZOOM)).toEqual(NO_SINGLE);
    expect(layer.markers!(day, undefined, vi.fn(), ZOOM, vi.fn())).toHaveLength(
      1
    );
  });
});

describe('polityLayer', () => {
  it('applies the Map date to every polity layer', () => {
    const day = asDay(42);
    const filters = polityLayer.filters(day);

    expect(Object.keys(filters).toSorted()).toEqual(
      polityLayer.layers.map(layer => layer.id).toSorted()
    );
    expect(filters['polity-fills']).toEqual(dateFilter(day, 'boundary'));
    expect(filters['polity-labels']).toEqual(dateFilter(day, 'label'));
    expect(filters['polity-hatch']).toEqual(dateFilter(day, 'hatch'));
    expect(filters['polity-borders']).toEqual(
      dateFilter(day, 'border', ['!', ['==', ['get', 'confidence'], 'low']])
    );
    expect(filters['polity-borders-low']).toEqual(
      dateFilter(day, 'border', ['==', ['get', 'confidence'], 'low'])
    );
  });

  // #1666 plan D11
  it('names and describes its panel row, and keeps its layer id', () => {
    expect(polityLayer.label).toBe('Polities');
    expect(polityLayer.description).toBe(
      'Colonies, republics, provinces, homelands'
    );
    expect(polityLayer.id).toBe('polity-borders');
  });

  it('belongs to the group Boundaries', () => {
    expect(polityLayer.group).toBe('boundaries');
  });

  // BND-04
  it('draws the hatch as a pattern fill after the tints, under the land texture', () => {
    const ids = polityLayer.layers.map(({ id }) => id);
    const hatch = polityLayer.layers.find(({ id }) => id === 'polity-hatch');

    expect(ids.indexOf('polity-hatch')).toBe(ids.indexOf('polity-fills') + 1);
    expect(hatch).toMatchObject({
      before: 'land-texture',
      paint: { 'fill-pattern': 'hatch-contested' },
      type: 'fill',
    });
    expect(polityLayer.patterns).toEqual({ 'hatch-contested': map.hatch });
  });

  // MAP-04
  it('sets the label with a format for a contested one, and the plain upper-case name for the rest', () => {
    const label = polityLayer.layers.find(({ id }) => id === 'polity-labels');
    const layout = label?.layout as Record<string, unknown>;
    const [, , contested, plain] = layout['text-field'] as unknown[];

    expect(layout).not.toHaveProperty('text-transform');
    expect(plain).toEqual(['upcase', ['get', 'name']]);
    expect(JSON.stringify(contested)).toContain('"contested · "');
    expect(contested).toEqual([
      'format',
      ['upcase', ['get', 'name']],
      {},
      '\n',
      {},
      ['concat', 'contested · ', ['get', 'other']],
      {
        'font-scale': map['contested-label'].size / map['polity-label'].size,
        'text-color': map['contested-label'].colour,
        'text-font': ['literal', ['Public Sans Italic']],
      },
    ]);
  });

  // MAP-04
  it('widens only a contested label, by the token, and keeps the tracking for both lines', () => {
    const label = polityLayer.layers.find(({ id }) => id === 'polity-labels');
    const layout = label?.layout as Record<string, unknown>;

    expect(layout['text-max-width']).toEqual([
      'case',
      ['has', 'other'],
      map['contested-label']['max-width'],
      map['polity-label']['max-width'],
    ]);
    expect(layout['text-letter-spacing']).toBe(map['polity-label'].tracking);
  });

  it('splits solid and dashed borders by confidence', () => {
    const filters = polityLayer.filters(asDay(1));

    expect(JSON.stringify(filters['polity-borders'])).toContain('"!"');
    expect(JSON.stringify(filters['polity-borders-low'])).not.toContain('"!"');
  });
});

// BND-10, MAP-05
describe('areaLayer', () => {
  const day = asDay(42);
  const ids = (layer: { layers: { id: string }[] }) =>
    layer.layers.map(({ id }) => id);

  it('is the row "African polities" after "Polities", in the group Boundaries, on the polities source', () => {
    expect(areaLayer).toMatchObject({
      description: 'Approximate areas on the Map date.',
      group: 'boundaries',
      id: 'area-fills',
      label: 'African polities',
    });
    expect(areaLayer.layers).toEqual(
      areaLayer.layers.map(() =>
        expect.objectContaining({ source: 'polities' })
      )
    );
    expect(areaLayer.sources).toEqual({});
  });

  it('applies the Map date to each drawing layer, by kind', () => {
    const filters = areaLayer.filters(day);

    expect(Object.keys(filters).toSorted()).toEqual(ids(areaLayer).toSorted());
    expect(filters['area-fills']).toEqual(dateFilter(day, 'area'));
    expect(filters['area-lines']).toEqual(dateFilter(day, 'area-border'));
    expect(filters['area-labels']).toEqual(dateFilter(day, 'area-label'));
  });

  it('draws a tint, a round dotted line and an italic label from the area tokens', () => {
    const [fill, line, label] = areaLayer.layers;

    expect(fill.paint).toEqual({ 'fill-color': map.area.fill });
    expect(line).toMatchObject({
      layout: { 'line-cap': 'round' },
      paint: {
        'line-color': map.area.colour,
        'line-dasharray': [Number.EPSILON, map.area['dot-gap']],
        'line-width': map.area.width,
      },
    });
    expect(label).toMatchObject({
      layout: {
        'text-font': ['Public Sans Italic'],
        'text-letter-spacing': map['context-label'].tracking,
        'text-size': map['context-label'].size,
        'text-transform': 'uppercase',
      },
      paint: { 'text-color': map.area.label },
    });
  });

  // Two areas of one shape want one point, so a label can move above or below it.
  it('lets an area label move off its point by the offset token', () => {
    const label = areaLayer.layers[2];

    expect(label.layout).toHaveProperty('text-variable-anchor', [
      'center',
      'top',
      'bottom',
    ]);
    expect(label.layout).toHaveProperty(
      'text-radial-offset',
      map.area['label-offset']
    );
  });

  it('puts the tint under the colony fills, and the line and label under the colony borders', () => {
    expect(areaLayer.layers.map(({ before }) => before)).toEqual([
      'polity-fills',
      ['district-labels', 'polity-borders'],
      'polity-borders',
    ]);
  });
});

// BND-05, BND-11, MAP-05
describe('districtLayer', () => {
  const day = asDay(42);
  const layer = districtLayer([
    { validFrom: asDay(10), validTo: asDay(50) },
    { validFrom: asDay(20), validTo: null },
  ]);
  const shows = (id: string, properties: Record<string, unknown>) =>
    featureFilter(layer.filters(day)[id], 'filter').filter(
      { zoom: 0 },
      asEvaluated({
        kind: 'district-border',
        validFrom: 1,
        validTo: null,
        ...properties,
      })
    );

  it('is the row "Districts" in the group Boundaries, off at first, on the polities source', () => {
    expect(layer).toMatchObject({
      group: 'boundaries',
      id: DISTRICT_ROW,
      label: 'Districts',
      sources: {},
      startsOff: true,
    });
    expect(layer.layers.map(({ id }) => id)).toEqual([
      'district-lines',
      'district-lines-low',
      'district-lines-shared',
      'district-lines-shared-low',
      'district-labels',
    ]);
    expect(layer.layers).toEqual(
      layer.layers.map(() => expect.objectContaining({ source: 'polities' }))
    );
  });

  it('reads "No districts", "1 district" and "n districts" for the Map date', () => {
    const text = layer.description as (day: Day) => string;

    expect(text(asDay(5))).toBe('No districts on this date');
    expect(text(asDay(15))).toBe('1 district on this date');
    expect(text(asDay(42))).toBe('2 districts on this date');
    expect(text(asDay(50))).toBe('1 district on this date');
  });

  it('draws each line with the district tokens, and the low lines with the border dash', () => {
    for (const part of layer.layers.filter(({ type }) => type === 'line')) {
      const paint = part.paint as Record<string, unknown>;
      const dashed = part.id.endsWith('-low');

      expect(paint['line-color']).toBe(map.district.colour);
      expect(paint['line-width']).toBe(map.district.width);
      expect(paint['line-dasharray']).toEqual(
        dashed ? [map.border['dash-on'], map.border['dash-off']] : undefined
      );
      expect(part.before).toBe('polity-borders');
    }
  });

  it('hides only the two shared layers while the "Polities" row is checked', () => {
    expect(
      layer.layers.map(part => 'hiddenBy' in part && part.hiddenBy)
    ).toEqual([false, false, polityLayer.id, polityLayer.id, false]);
  });

  // MAP-06: the look of a district name.
  describe('the district names', () => {
    const label = layer.layers.find(({ id }) => id === 'district-labels');

    it('draws Public Sans SemiBold in the case of the data, from the tokens', () => {
      expect(label).toMatchObject({
        before: 'polity-borders',
        source: 'polities',
        type: 'symbol',
      });
      expect(label?.minzoom).toBe(map['district-label']['zoom-min']);
      expect(label?.layout).toMatchObject({ 'text-field': ['get', 'name'] });
      expect(label?.layout).toHaveProperty('text-font', [
        'Public Sans SemiBold',
      ]);
      expect(label?.layout).toHaveProperty(
        'text-size',
        map['district-label'].size
      );
      expect(label?.paint).toHaveProperty(
        'text-color',
        map['district-label'].colour
      );
      expect(label?.paint).toMatchObject({
        'text-halo-color': map['label-halo'].colour,
        'text-halo-width': map['label-halo'].width,
      });
      expect(label?.layout).not.toHaveProperty('text-transform');
      expect(label?.layout).not.toHaveProperty('text-allow-overlap');
    });

    // MAP-06
    it('can move off its point by the offset token', () => {
      expect(label?.layout).toHaveProperty('text-variable-anchor', [
        'center',
        'top',
        'bottom',
      ]);
      expect(label?.layout).toHaveProperty(
        'text-radial-offset',
        map.area['label-offset']
      );
    });

    it('keeps the label of the Map date', () => {
      expect(layer.filters(day)['district-labels']).toEqual(
        dateFilter(day, 'district-label')
      );
    });
  });

  // NFR-06
  it('keeps each line to one filter: kind, confidence and shared', () => {
    expect(shows('district-lines', { confidence: 'high' })).toBe(true);
    expect(shows('district-lines', { confidence: 'low' })).toBe(false);
    expect(shows('district-lines', { confidence: 'high', shared: true })).toBe(
      false
    );
    expect(shows('district-lines-low', { confidence: 'low' })).toBe(true);
    expect(shows('district-lines-low', { confidence: 'high' })).toBe(false);
    expect(
      shows('district-lines-low', { confidence: 'low', shared: true })
    ).toBe(false);
    expect(
      shows('district-lines-shared', { confidence: 'high', shared: true })
    ).toBe(true);
    expect(shows('district-lines-shared', { confidence: 'high' })).toBe(false);
    expect(
      shows('district-lines-shared-low', { confidence: 'low', shared: true })
    ).toBe(true);
    expect(
      shows('district-lines-shared-low', { confidence: 'high', shared: true })
    ).toBe(false);
    expect(
      shows('district-lines', { confidence: 'high', kind: 'border' })
    ).toBe(false);
  });

  it('applies the Map date to each line', () => {
    expect(layer.filters(day)['district-lines']).toEqual(
      dateFilter(
        day,
        'district-border',
        ['!', ['==', ['get', 'shared'], true]],
        ['!', ['==', ['get', 'confidence'], 'low']]
      )
    );
    expect(shows('district-lines', { confidence: 'high', validFrom: 43 })).toBe(
      false
    );
    expect(shows('district-lines', { confidence: 'high', validTo: 42 })).toBe(
      false
    );
  });
});

const withShown = (pin: MapPin): ShownPin => ({
  ...pin,
  shown: shownDays(pin, EVENT_WINDOW_YEARS),
});

const pinOn = (
  id: number,
  from: string,
  to: null | string,
  eventType: MapPin['eventType'] = 'residence'
): ShownPin =>
  withShown({
    date1: from.slice(0, 4),
    eventType,
    id: `pin-${id}` as MapPin['id'],
    latitude: -33.9,
    longitude: 18.4,
    personId: 'person-1' as MapPin['personId'],
    placeId: `place-${id}` as MapPin['placeId'],
    qualifier: 'EXACT',
    span: { validFrom: toDay(from), validTo: to === null ? null : toDay(to) },
  });
// The span that a Pin dated FROM 1840 TO 1855 gets: it ends on 1856-01-01.
const RESIDENCE: ShownPin = withShown({
  ...pinOn(1, '1840-01-01', null),
  span: spanOf(fuzzyDateOf('FROM', '1840', '1855'), {}),
});

type PinsLayer = ReturnType<typeof pinsLayer>;

const pinFeatures = (layer: PinsLayer) =>
  (layer.sources.pins as { data: { features: Feature[] } }).data.features;
const drawnOnDay = (layer: PinsLayer, day: string) => {
  const [filter] = Object.values(layer.filters(toDay(day), undefined, ZOOM));

  return featureFilter(filter, 'filter').filter(
    { zoom: 0 },
    {
      geometry: [],
      id: 1,
      properties: pinFeatures(layer)[0].properties!,
      type: 1,
    }
  );
};
const drawnSpans = (layer: PinsLayer) =>
  pinFeatures(layer).map(({ properties }) => [
    properties!.id,
    properties!.validFrom,
    properties!.validTo,
  ]);

// PIN-03, PIN-06
describe('pinsLayer', () => {
  const layer = pinsLayer([RESIDENCE]);
  const shown = (day: string, pins = [RESIDENCE]) => {
    const [filter] = Object.values(
      pinsLayer(pins).filters(toDay(day), undefined, ZOOM)
    );

    return featureFilter(filter, 'filter').filter(
      { zoom: 0 },
      {
        geometry: [],
        id: 1,
        properties: {
          place: '18.4,-33.9',
          validFrom: pins[0].shown.validFrom,
          validTo: pins[0].shown.validTo,
        },
        type: 1,
      }
    );
  };

  it('shows a residence from 1840 to 1855 in 1850 and hides it in 1860', () => {
    expect(shown('1850-06-01')).toBe(true);
    expect(shown('1860-06-01')).toBe(false);
  });

  it('puts one point at the Place of each Pin, with its event type and span', () => {
    const source = pinsLayer([RESIDENCE, pinOn(2, '1900-01-01', null, 'birth')])
      .sources.pins;

    expect(source).toEqual({
      data: {
        features: [
          {
            geometry: { coordinates: [18.4, -33.9], type: 'Point' },
            properties: {
              eventType: 'residence',
              id: 'pin-1',
              place: '18.4,-33.9',
              step: 'year',
              validFrom: RESIDENCE.shown.validFrom,
              validTo: RESIDENCE.shown.validTo,
            },
            type: 'Feature',
          },
          expect.objectContaining({
            properties: expect.objectContaining({
              eventType: 'birth',
              validFrom: toDay('1895-01-01'),
              validTo: toDay('1906-01-01'),
            }),
          }),
        ],
        type: 'FeatureCollection',
      },
      type: 'geojson',
    });
  });

  // EXP-02
  it('gives an uncertain Pin a step and a sure Pin none, and fades only the first', () => {
    const features = (
      pinsLayer([
        { ...pinOn(1, '1850-03-14', null), date1: '1850-03-14' },
        { ...pinOn(2, '1850-01-01', null), date1: '1850-03', longitude: 19 },
        { ...pinOn(3, '1850-01-01', null), longitude: 20, qualifier: 'ABT' },
        { ...pinOn(4, '1850-01-01', null), longitude: 21, qualifier: 'BEF' },
      ]).sources.pins as { data: { features: Feature[] } }
    ).data.features;
    const opacity = layer.layers.find(({ id }) => id === 'pins')?.paint?.[
      'icon-opacity' as never
    ];

    expect(features.map(({ properties }) => properties?.step)).toEqual([
      undefined,
      'month',
      'near',
      'far',
    ]);
    expect('step' in features[0].properties!).toBe(false);
    expect(opacity).toEqual([
      'case',
      ['has', 'step'],
      map.pin['fuzzy-opacity'],
      1,
    ]);
  });

  it('draws each event type with its own icon and lets Pins on one Place overlap', () => {
    const drawing = layer.layers.find(({ id }) => id === 'pins');

    expect(Object.keys(layer.icons ?? {})).toEqual([
      ...EVENT_ORDER.map(event => `pin-${event}`),
      'pin-inferred-ring',
    ]);
    expect(layer.icons).toMatchObject(
      Object.fromEntries(
        EVENT_ORDER.map(event => [`pin-${event}`, EVENT_PATHS[event]])
      )
    );
    expect(drawing).toMatchObject({
      id: 'pins',
      layout: {
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-image': ['concat', 'pin-', ['get', 'eventType']],
        'icon-size': map.pin.size / 24,
      },
      paint: {
        'icon-color': '#9a3b12',
        'icon-halo-color': '#ffffff',
        'icon-halo-width': 2,
      },
      source: 'pins',
      type: 'symbol',
    });
  });

  it('names its panel row and the filter of each drawing layer', () => {
    expect(layer.label).toBe('Pins');
    expect(layer.group).toBe('pins');
    expect(layer.id).toBe('pins');
    expect(
      Object.keys(
        layer.filters(toDay('1850-01-01'), undefined, ZOOM)
      ).toSorted()
    ).toEqual(layer.layers.map(({ id }) => id).toSorted());
  });

  // PIN-02: a click picks the Pin symbol, not its ring
  it('lets a click pick only the Pin symbols', () => {
    expect(layer.select).toEqual(['pins']);
  });

  // PIN-02, #862 D3
  describe('selection ring', () => {
    const [halo, , ring] = layer.layers;
    const symbols = layer.layers.at(-1)!;
    const ringShows = (id: string, day: string, open?: string) => {
      const filter = layer.filters(toDay(day), open, ZOOM)['pins-selected'];

      return featureFilter(filter, 'filter').filter(
        { zoom: 0 },
        {
          geometry: [],
          id: 1,
          properties: {
            id,
            place: '18.4,-33.9',
            validFrom: RESIDENCE.span.validFrom,
            validTo: RESIDENCE.span.validTo,
          },
          type: 1,
        }
      );
    };

    it('draws two rings under the symbols, from the map.selected tokens', () => {
      expect([halo.id, ring.id, symbols.id]).toEqual([
        'pins-halo',
        'pins-selected',
        'pins',
      ]);
      // The Map-pin-count board: a brand ring of r 16 and a white ring of r 20.5 at 0.8, as svg circles.
      expect(halo).toMatchObject({
        paint: {
          'circle-color': 'transparent',
          'circle-radius': 19.5,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-opacity': 0.8,
          'circle-stroke-width': 2,
        },
        source: 'pins',
        type: 'circle',
      });
      expect(ring).toMatchObject({
        paint: {
          'circle-color': 'transparent',
          'circle-radius': 14.75,
          'circle-stroke-color': expect.stringMatching(/^#/),
          'circle-stroke-width': 2.5,
        },
        source: 'pins',
        type: 'circle',
      });
    });

    it('shows on the open Pin only', () => {
      expect(ringShows('pin-1', '1850-06-01', 'pin-1')).toBe(true);
      expect(ringShows('pin-2', '1850-06-01', 'pin-1')).toBe(false);
    });

    it('shows on no Pin when none is open', () => {
      expect(ringShows('pin-1', '1850-06-01')).toBe(false);
    });

    it('matches the empty id when none is open, which no Pin has', () => {
      const filters = layer.filters(toDay('1850-06-01'), undefined, ZOOM);

      expect(filters['pins-selected']).toEqual([
        'all',
        expect.anything(),
        expect.anything(),
        ['==', ['get', 'id'], ''],
      ]);
      expect(filters['pins-halo']).toEqual(filters['pins-selected']);
    });

    it('goes when the Map date hides the Pin', () => {
      expect(ringShows('pin-1', '1860-06-01', 'pin-1')).toBe(false);
    });

    it('filters both circles the same way', () => {
      const filters = layer.filters(toDay('1850-06-01'), 'pin-1', ZOOM);

      expect(filters['pins-halo']).toEqual(filters['pins-selected']);
    });
  });

  // PIN-10
  describe('inferred ring', () => {
    const inferredPin: ShownPin = {
      ...RESIDENCE,
      id: 'pin-9' as MapPin['id'],
      inferredFrom: 'pin-1' as NonNullable<MapPin['inferredFrom']>,
    };
    const withInferred = pinsLayer([inferredPin]);
    const featuresOf = (pinLayer: typeof layer) =>
      (pinLayer.sources.pins as { data: { features: Feature[] } }).data
        .features;
    const ringShows = (day: string) =>
      featureFilter(
        withInferred.filters(toDay(day), undefined, ZOOM)['pins-inferred'],
        'filter'
      ).filter(
        { zoom: 0 },
        {
          geometry: [],
          id: 1,
          properties: {
            inferred: true,
            place: '18.4,-33.9',
            validFrom: inferredPin.shown.validFrom,
            validTo: inferredPin.shown.validTo,
          },
          type: 1,
        }
      );

    it('marks a Pin with an inferred Place and no other Pin', () => {
      expect(featuresOf(withInferred)[0].properties?.inferred).toBe(true);
      expect(featuresOf(layer)[0].properties).not.toHaveProperty('inferred');
    });

    it('draws the white halo under the selection ring, and the dashed ring under the symbols', () => {
      expect(layer.layers.map(({ id }) => id)).toEqual([
        'pins-halo',
        'pins-inferred-halo',
        'pins-selected',
        'pins-inferred',
        'pins',
      ]);
    });

    it('draws the halo as a white circle at the ring radius, from the map.inferred tokens', () => {
      expect(
        layer.layers.find(({ id }) => id === 'pins-inferred-halo')
      ).toEqual({
        id: 'pins-inferred-halo',
        paint: {
          'circle-color': 'transparent',
          'circle-radius': 10.75,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 4.5,
        },
        source: 'pins',
        type: 'circle',
      });
    });

    it('draws the ring as an icon in the Pin colour at full opacity, at icon size 1', () => {
      expect(layer.layers.find(({ id }) => id === 'pins-inferred')).toEqual({
        id: 'pins-inferred',
        layout: {
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-image': 'pin-inferred-ring',
        },
        paint: { 'icon-color': '#9a3b12', 'icon-opacity': 1 },
        source: 'pins',
        type: 'symbol',
      });
      expect(layer.icons?.['pin-inferred-ring']).toMatch(/^M /);
    });

    it('shows on the inferred Pin within its dates, and not outside them', () => {
      expect(ringShows('1850-06-01')).toBe(true);
      expect(ringShows('1860-06-01')).toBe(false);
    });

    it('filters on the inferred property, and on the span, for both layers', () => {
      const filters = withInferred.filters(toDay('1850-06-01'));

      expect(filters['pins-inferred-halo']).toEqual(filters['pins-inferred']);
      expect(JSON.stringify(filters['pins-inferred'])).toContain('inferred');
    });

    it('draws no ring in the count marker: a Place with two Pins is not single', () => {
      const both = pinsLayer([
        RESIDENCE,
        {
          ...inferredPin,
          id: 'pin-2' as MapPin['id'],
          placeId: 'place-1' as MapPin['placeId'],
        },
      ]);

      expect(both.single(toDay('1850-06-01'), ZOOM)).toEqual(NO_SINGLE);
    });
  });

  it('counts the Pins that the map shows on the Map date in the caption', () => {
    const pins = [
      RESIDENCE,
      pinOn(2, '1900-01-01', '1910-01-01'),
      pinOn(3, '1950-01-01', null, 'death'),
    ];
    const caption = pinsLayer(pins).description;

    expect(typeof caption).toBe('function');
    expect((caption as (day: Day) => string)(toDay('1850-06-01'))).toBe(
      '1 of 3 shown on this date'
    );
    expect((caption as (day: Day) => string)(toDay('1860-06-01'))).toBe(
      '0 of 3 shown on this date'
    );
    expect((caption as (day: Day) => string)(toDay('1948-06-01'))).toBe(
      '1 of 3 shown on this date'
    );
    expect((caption as (day: Day) => string)(toDay('2000-06-01'))).toBe(
      '0 of 3 shown on this date'
    );
  });

  // EXP-01
  it('counts a Point event within its window and a Range event within its span', () => {
    const caption = pinsLayer([
      { ...pinOn(1, '1850-01-01', null, 'birth'), date1: '1850' },
      pinOn(2, '1900-01-01', '1910-01-01'),
    ]).description as (day: Day) => string;

    expect(caption(toDay('1853-06-01'))).toBe('1 of 2 shown on this date');
  });

  // EXP-01
  it('draws a Point event only within 5 years of its date', () => {
    const layer = pinsLayer([pinOn(1, '1850-01-01', null, 'birth')]);
    const drawn = (day: string) => drawnOnDay(layer, day);

    expect(drawn('1855-06-01')).toBe(true);
    expect(drawn('1856-06-01')).toBe(false);
  });

  // EXP-01
  describe('with a chosen Event window', () => {
    const birth = (date1: string, date2?: string): MapPin => ({
      ...pinOn(1, '1850-01-01', null, 'birth'),
      date1,
      date2,
      qualifier: 'EXACT',
    });
    const drawnOn = (pin: MapPin, years: number, day: string) =>
      drawnOnDay(pinsLayer([pin], years), day);

    it('shows a birth on 14 March 1850 on its days only at 0 years', () => {
      const pin = birth('1850-03-14');

      expect(drawnOn(pin, 0, '1850-03-14')).toBe(true);
      expect(drawnOn(pin, 0, '1850-03-13')).toBe(false);
      expect(drawnOn(pin, 0, '1850-03-15')).toBe(false);
    });

    it('shows a birth on 14 March 1850 from 1840 to 1860 at 10 years', () => {
      const pin = birth('1850-03-14');

      expect(drawnOn(pin, 10, '1840-03-14')).toBe(true);
      expect(drawnOn(pin, 10, '1840-03-13')).toBe(false);
      expect(drawnOn(pin, 10, '1860-03-14')).toBe(true);
      expect(drawnOn(pin, 10, '1860-03-15')).toBe(false);
    });

    it('shows a birth in 1850 from 1825 to 31 December 1875 at 25 years', () => {
      const pin = birth('1850');

      expect(drawnOn(pin, 25, '1825-01-01')).toBe(true);
      expect(drawnOn(pin, 25, '1875-12-31')).toBe(true);
      expect(drawnOn(pin, 25, '1876-01-01')).toBe(false);
    });

    it('keeps a Range event to its span at 25 years', () => {
      expect(drawnOn(RESIDENCE, 25, '1860-06-01')).toBe(false);
    });

    it('counts the Pins that a window shows in the caption', () => {
      const caption = pinsLayer(
        [birth('1850'), pinOn(2, '1900-01-01', '1910-01-01')],
        1
      ).description as (day: Day) => string;

      expect(caption(toDay('1853-06-01'))).toBe('0 of 2 shown on this date');
    });
  });

  describe('a Place with several Pins', () => {
    const shared = [
      pinOn(2, '1890-01-01', '1906-01-01'),
      { ...pinOn(3, '1899-01-01', '1900-01-01', 'marriage'), date1: '1899' },
      pinOn(4, '1901-01-01', '1902-01-01', 'birth'),
    ];
    const marked = pinsLayer(shared);
    const markersOn = (day: string, open?: string) =>
      marked.markers!(toDay(day), open, () => {}, ZOOM, vi.fn());
    const only = (place: string) => [
      'in',
      ['get', 'place'],
      ['literal', [place]],
    ];

    it('holds each Pin once, on its shown days', () => {
      expect(drawnSpans(marked)).toEqual([
        ['pin-2', toDay('1890-01-01'), toDay('1906-01-01')],
        ['pin-3', toDay('1894-01-01'), toDay('1905-01-01')],
        ['pin-4', toDay('1896-01-01'), toDay('1907-01-01')],
      ]);
    });

    it('is single only on the days its Place shows one Pin', () => {
      expect(marked.single(toDay('1892-06-01'), ZOOM)).toEqual(
        only('18.4,-33.9')
      );
      expect(marked.single(toDay('1899-06-01'), ZOOM)).toEqual(NO_SINGLE);
      expect(marked.single(toDay('1906-06-01'), ZOOM)).toEqual(
        only('18.4,-33.9')
      );
    });

    it('has no single Place before the map has a zoom', () => {
      expect(marked.single(toDay('1892-06-01'), undefined)).toEqual(NO_SINGLE);
    });

    it('places a count marker with the Pins of the Map date, in date order (#863 D2)', () => {
      const [marker] = markersOn('1899-06-01');
      const { props } = marker.node as ReactElement<
        ComponentProps<typeof PlaceMarker>
      >;

      expect(marker.key).toBe('18.4,-33.9');
      expect(marker.position).toEqual([18.4, -33.9]);
      expect(props.pins).toEqual([
        { event: 'residence', id: 'pin-2', reading: 'In 1890' },
        { event: 'marriage', id: 'pin-3', reading: 'In 1899' },
        { event: 'birth', id: 'pin-4', reading: 'In 1901' },
      ]);
      expect(props.selected).toBe(false);
    });

    // EXP-01
    it('draws a birth, then a count marker, then a residence at one Place', () => {
      const birth = {
        ...pinOn(5, '1850-01-01', null, 'birth'),
        date1: '1850',
      };
      const residence = {
        ...pinOn(6, '1852-01-01', '1861-01-01'),
        date1: '1852',
      };
      const layer = pinsLayer([birth, residence]);
      const markers = (day: string) =>
        layer.markers!(toDay(day), undefined, () => {}, ZOOM, vi.fn());
      const singleOn = (day: string) => layer.single(toDay(day), ZOOM);

      expect(singleOn('1849-06-01')).toEqual(only('18.4,-33.9'));
      expect(singleOn('1854-06-01')).toEqual(NO_SINGLE);
      expect(singleOn('1858-06-01')).toEqual(only('18.4,-33.9'));
      expect(markers('1849-06-01')).toEqual([]);
      expect(markers('1854-06-01')).toHaveLength(1);
      expect(markers('1858-06-01')).toEqual([]);
    });

    it('places no marker on a day the Place shows one Pin', () => {
      expect(markersOn('1892-06-01')).toEqual([]);
    });

    // PIN-02
    it('selects the marker whose Place holds the open Pin, and passes on an open (#863 D4)', () => {
      const onOpen = vi.fn();
      const [marker] = marked.markers!(
        toDay('1901-06-01'),
        'pin-4',
        onOpen,
        ZOOM,
        vi.fn()
      );
      const { props } = marker.node as ReactElement<
        ComponentProps<typeof PlaceMarker>
      >;

      expect(props.selected).toBe(true);
      props.onOpen('pin-2');
      expect(onOpen).toHaveBeenCalledWith('pin-2');
    });
  });

  // EXP-08
  describe('Places that overlap', () => {
    // 0.659° east is about 30px at zoom 5, and about 240px at zoom 8.
    const near = [
      pinOn(2, '1890-01-01', '1900-01-01'),
      { ...pinOn(3, '1890-01-01', '1900-01-01'), longitude: 19.059 },
    ];
    const joined = pinsLayer(near);
    const day = toDay('1895-06-01');
    const markers = (zoom: number, onZoom = vi.fn(), pins = joined) =>
      pins.markers!(day, undefined, vi.fn(), zoom, onZoom);

    it('makes one marker at the middle of the Pins, and no single Place', () => {
      const [marker] = markers(ZOOM);

      expect(markers(ZOOM)).toHaveLength(1);
      expect(marker.position[0]).toBeCloseTo(18.7295, 3);
      expect(joined.single(day, ZOOM)).toEqual(NO_SINGLE);
    });

    it('has the key of its first Place', () => {
      expect(markers(ZOOM)[0].key).toBe('18.4,-33.9');
    });

    it('zooms in on a press, to the middle and the split zoom', () => {
      const onZoom = vi.fn();
      const { props } = markers(ZOOM, onZoom)[0].node as ReactElement<
        ComponentProps<typeof PlaceMarker>
      >;

      props.onZoom!(true);
      expect(onZoom).toHaveBeenCalledWith(
        markers(ZOOM)[0].position,
        expect.any(Number),
        true
      );
      expect(onZoom.mock.calls[0][1]).toBeGreaterThan(ZOOM);
      expect(onZoom.mock.calls[0][1]).toBeLessThanOrEqual(10);
    });

    it('splits into two single Places at a closer zoom', () => {
      expect(markers(8)).toEqual([]);
      expect(joined.single(day, 8)).toEqual([
        'in',
        ['get', 'place'],
        ['literal', ['18.4,-33.9', '19.059,-33.9']],
      ]);
    });

    it('fans out a group of one Place, with no zoom on a press', () => {
      const same = pinsLayer([
        pinOn(2, '1890-01-01', '1900-01-01'),
        pinOn(3, '1890-01-01', '1900-01-01'),
      ]);
      const { props } = markers(ZOOM, vi.fn(), same)[0].node as ReactElement<
        ComponentProps<typeof PlaceMarker>
      >;

      expect(props.onZoom).toBeUndefined();
    });

    it('keeps the ocean group apart from a group of Pins', () => {
      const withOcean = pinsLayer(near, 5, () => true, [
        {
          date1: '1895',
          eventType: 'residence',
          id: 'pin-9' as MapPin['id'],
          personId: 'person-1' as MapPin['personId'],
          qualifier: 'EXACT',
          span: { validFrom: toDay('1890-01-01'), validTo: null },
        },
      ]);

      expect(markers(ZOOM, vi.fn(), withOcean).map(({ key }) => key)).toEqual([
        '18.4,-33.9',
        'ocean',
      ]);
    });

    it('keeps the grouping for a repeat of the same day and zoom', () => {
      const keys = (zoom: number) =>
        (
          joined.single(day, zoom) as [string, unknown, [string, string[]]]
        )[2][1];

      expect(keys(ZOOM)).toBe(keys(ZOOM));
      expect(keys(8)).not.toBe(keys(ZOOM));
    });
  });

  // EXP-03
  describe('with a keep predicate', () => {
    const notBirth = ({ eventType }: UnmappedPin) => eventType !== 'birth';
    const at = (
      id: number,
      eventType: MapPin['eventType'],
      from = '1890-01-01',
      to: null | string = '1895-01-01'
    ) => pinOn(id, from, to, eventType);
    const featureIds = (layer: ReturnType<typeof pinsLayer>) =>
      (
        layer.sources.pins as { data: { features: Feature[] } }
      ).data.features.map(({ properties }) => properties!.id);

    it('leaves a hidden Pin out of the source', () => {
      const layer = pinsLayer(
        [at(2, 'birth'), at(3, 'residence')],
        undefined,
        notBirth
      );

      expect(featureIds(layer)).toEqual(['pin-3']);
    });

    it('shows the other Pin alone when it shared a Place with a hidden Pin', () => {
      const pins = [at(2, 'birth'), at(2, 'residence')].map((pin, index) => ({
        ...pin,
        id: `pin-${index + 2}` as MapPin['id'],
        placeId: 'place-shared' as MapPin['placeId'],
      }));
      const layer = pinsLayer(pins, undefined, notBirth);

      expect(featureIds(layer)).toEqual(['pin-3']);
      expect(
        layer.markers!(toDay('1892-06-01'), undefined, vi.fn(), ZOOM, vi.fn())
      ).toEqual([]);
    });

    it('counts the kept Pins in the count marker', () => {
      const pins = [at(2, 'birth'), at(3, 'residence'), at(4, 'death')].map(
        pin => ({
          ...pin,
          placeId: 'place-shared' as MapPin['placeId'],
        })
      );
      const [marker] = pinsLayer(pins, undefined, notBirth).markers!(
        toDay('1892-06-01'),
        undefined,
        () => {},
        ZOOM,
        vi.fn()
      );
      const { props } = marker.node as ReactElement<
        ComponentProps<typeof PlaceMarker>
      >;

      expect(props.pins).toHaveLength(2);
    });

    it('reads the kept Pins on the date, of all Pins', () => {
      const caption = pinsLayer(
        [at(2, 'birth'), at(3, 'residence')],
        undefined,
        notBirth
      ).description as (day: Day) => string;

      expect(caption(toDay('1892-06-01'))).toBe('1 of 2 shown on this date');
    });

    it('keeps each Pin with no predicate', () => {
      expect(featureIds(pinsLayer([at(2, 'birth')]))).toEqual(['pin-2']);
    });
  });

  describe('the ocean group', () => {
    const unmappedOn = (
      id: number,
      from: string,
      to: null | string,
      eventType: MapPin['eventType'] = 'residence'
    ): UnmappedPin => {
      const pin = pinOn(id, from, to, eventType);

      return {
        date1: pin.date1,
        eventType: pin.eventType,
        id: pin.id,
        personId: pin.personId,
        qualifier: pin.qualifier,
        span: pin.span,
      };
    };
    const groupOn = (layer: ReturnType<typeof pinsLayer>, day: string) =>
      layer.markers!(toDay(day), undefined, () => {}, ZOOM, vi.fn()).filter(
        ({ key }) => key === 'ocean'
      );
    const countOf = (marker: { node: unknown }) =>
      (marker.node as ReactElement<ComponentProps<typeof OceanGroup>>).props;
    // A residence from 1840 to 1855.
    const RESIDENT: UnmappedPin = {
      ...unmappedOn(9, '1840-01-01', null),
      span: spanOf(fuzzyDateOf('FROM', '1840', '1855'), {}),
    };

    // PIN-10
    it('sits at OCEAN_POINT with a count, and a press opens the list', () => {
      const onOpen = vi.fn();
      const [group] = pinsLayer([], 5, () => true, [RESIDENT]).markers!(
        toDay('1850-06-01'),
        undefined,
        onOpen,
        ZOOM,
        vi.fn()
      ).filter(({ key }) => key === 'ocean');

      expect(group.position).toEqual(OCEAN_POINT);
      expect(countOf(group).count).toBe(1);
      expect(countOf(group).selected).toBe(false);
      countOf(group).onClick!();
      expect(onOpen).toHaveBeenCalledWith(OCEAN_ID);
    });

    // PIN-10
    it('has its Selected look while the list is open', () => {
      const [group] = pinsLayer([], 5, () => true, [RESIDENT]).markers!(
        toDay('1850-06-01'),
        OCEAN_ID,
        () => {},
        ZOOM,
        vi.fn()
      ).filter(({ key }) => key === 'ocean');

      expect(countOf(group).selected).toBe(true);
    });

    // PIN-10
    it('shows at 1850 and not at 1860 for a residence from 1840 to 1855', () => {
      const layer = pinsLayer([], 5, () => true, [RESIDENT]);

      expect(groupOn(layer, '1850-06-01')).toHaveLength(1);
      expect(groupOn(layer, '1860-06-01')).toHaveLength(0);
    });

    // PIN-04
    it('counts an ABT 1850 pin on the days of a Pin with a Place', () => {
      const dated = (pin: MapPin): MapPin => ({
        ...pin,
        date1: '1850',
        eventType: 'birth',
        qualifier: 'ABT',
        span: spanOf(fuzzyDateOf('ABT', '1850'), {}),
      });
      const placed = dated(pinOn(1, '1850-01-01', null));
      const none = {
        ...unmappedOn(2, '1850-01-01', null),
        date1: '1850',
        eventType: 'birth',
        qualifier: 'ABT',
        span: placed.span,
      } as UnmappedPin;
      const withPlace = pinsLayer([placed]).filters;
      const group = pinsLayer([], 5, () => true, [none]);

      for (const day of [
        '1842-12-31',
        '1843-01-01',
        '1857-12-31',
        '1858-01-01',
      ]) {
        const [filter] = Object.values(withPlace(toDay(day), undefined, ZOOM));
        const onMap = featureFilter(filter, 'filter').filter(
          { zoom: 0 },
          {
            geometry: [],
            id: 1,
            properties: {
              place: '18.4,-33.9',
              validFrom: shownDays(placed, 5).validFrom,
              validTo: shownDays(placed, 5).validTo,
            },
            type: 1,
          }
        );

        expect(groupOn(group, day).length === 1).toBe(onMap);
      }
    });

    // A birth in 1850 with no known place.
    const birth: UnmappedPin = {
      ...unmappedOn(3, '1850-01-01', null, 'birth'),
      date1: '1850',
      qualifier: 'EXACT',
      span: spanOf(fuzzyDateOf('EXACT', '1850'), {}),
    };

    // EXP-01
    it('shows a birth on the four edge days of a window of 5 years', () => {
      const layer = pinsLayer([], 5, () => true, [birth]);

      expect(groupOn(layer, '1845-01-01')).toHaveLength(1);
      expect(groupOn(layer, '1855-12-31')).toHaveLength(1);
      expect(groupOn(layer, '1844-12-31')).toHaveLength(0);
      expect(groupOn(layer, '1856-01-01')).toHaveLength(0);
    });

    // EXP-01
    it('goes at a window of 0 years on 1853-01-01', () => {
      expect(
        groupOn(
          pinsLayer([], 5, () => true, [birth]),
          '1853-01-01'
        )
      ).toHaveLength(1);
      expect(
        groupOn(
          pinsLayer([], 0, () => true, [birth]),
          '1853-01-01'
        )
      ).toHaveLength(0);
    });

    // EXP-03
    it('counts the kept pins only, and gives each a fixed key', () => {
      const other = {
        ...unmappedOn(8, '1840-01-01', null),
        personId: 'person-2' as MapPin['personId'],
      };
      const layer = pinsLayer(
        [],
        5,
        ({ personId }) => personId === other.personId,
        [RESIDENT, other]
      );
      const [group] = groupOn(layer, '1850-06-01');

      expect(countOf(group).count).toBe(1);
      expect(group.key).toBe('ocean');
    });

    // PIN-10
    it('counts the group in both numbers of the row', () => {
      const caption = pinsLayer(
        [RESIDENCE, pinOn(2, '1900-01-01', '1910-01-01')],
        5,
        () => true,
        [RESIDENT]
      ).description as (day: Day) => string;

      expect(caption(toDay('1850-06-01'))).toBe('2 of 3 shown on this date');
    });

    // PIN-10
    it('draws no group with no Unmapped pin', () => {
      expect(groupOn(pinsLayer([RESIDENCE]), '1850-06-01')).toHaveLength(0);
    });
  });

  it('has no feature and reads "0 of 0" for no Pins', () => {
    const none = pinsLayer([]);

    expect(none.sources.pins).toMatchObject({
      data: { features: [], type: 'FeatureCollection' },
    });
    expect(
      (none.description as (day: Day) => string)(toDay('1850-01-01'))
    ).toBe('0 of 0 shown on this date');
  });
});

// The server page passes each layer, whose `filters` is a function, to the client map.
describe('layer files', () => {
  const files = globSync('features/map/layers/*.ts');

  it.each(files)('%s starts with the use client directive', file => {
    const code = readFileSync(file, 'utf8')
      .split('\n')
      .filter(line => !line.startsWith('//'))
      .join('\n')
      .trimStart();

    expect(code).toMatch(/^'use client';/);
  });
});
