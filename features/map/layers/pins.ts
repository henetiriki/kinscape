// The page passes `pinsLayer` output to the client map; its `filters` is a function.
'use client';

import type { Feature, FeatureCollection, Point } from 'geojson';
import type { ExpressionSpecification } from 'maplibre-gl';

import { createElement } from 'react';

import type {
  FanPin,
  Layer,
  PinsLayer,
  Single,
  ZoomTo,
} from '@ks/features/map/types';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type {
  MapPin,
  PinGroups,
  ShownPin,
  UnmappedPin,
} from '@ks/lib/domain/pins/types.ts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

import { map } from '@ks/design/tokens.generated.ts';
import { OceanGroup } from '@ks/features/map/components/CountMarker';
import { PlaceMarker } from '@ks/features/map/components/PlaceMarker';
import { spanFilter } from '@ks/features/map/filter';
import { GLYPH } from '@ks/features/map/icons';
import { readFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date-text.mts';
import { dashedRing } from '@ks/lib/domain/map/ring.mts';
import { OCEAN_POINT } from '@ks/lib/domain/map/view.mts';
import {
  groupByPlace,
  pinGroups,
  placeKey,
} from '@ks/lib/domain/pins/shared-places.mts';
import { EVENT_WINDOW_YEARS, shownPins } from '@ks/lib/domain/pins/shown.mts';
import { haloStepOf } from '@ks/lib/domain/pins/uncertainty.mts';
import { isCurrentOn } from '@ks/lib/domain/validity/validity.mts';
import { EVENT_ORDER, EVENT_PATHS } from '@ks/lib/ui/EventGlyph';

// Every colour and width comes from the `map` export of design/tokens.generated.ts.
/** A Pin draws at `map.pin.size`, as the glyphs of `map-pin-fan`; an icon image is `GLYPH` wide. */
const ICON_SIZE = map.pin.size / GLYPH;

/**
 * A token's `radius` is the centre line of its ring, as an svg circle takes it. MapLibre draws a
 * circle stroke outside `circle-radius`, so the fill radius is half the stroke width less.
 */
const ringRadius = ({ radius, width }: { radius: number; width: number }) =>
  radius - width / 2;

/** The image id of an Event type is this prefix and its name; the style builds it the same way. */
const PREFIX = 'pin-';

/** The image of the dashed ring; it draws at the default `icon-size` 1, so its outer edge is 14px from the centre. */
const RING_IMAGE = `${PREFIX}inferred-ring`;

/**
 * A Pin on its shown days, with the key of its Place. An uncertain Pin has a `step` (EXP-02); a Pin
 * of one day has no `step` key. The map draws it only while its Place is single (EXP-08).
 */
const featureOf = (pin: ShownPin): Feature<Point> => {
  const { eventType, id, inferredFrom, latitude, longitude, shown } = pin;
  const step = haloStepOf(pin);

  return {
    geometry: { coordinates: [longitude, latitude], type: 'Point' },
    properties: {
      eventType,
      id,
      ...(inferredFrom !== undefined && { inferred: true }),
      place: placeKey(pin),
      ...(step && { step }),
      validFrom: shown.validFrom,
      validTo: shown.validTo,
    },
    type: 'Feature',
  };
};

const fanPinOf = (pin: MapPin): FanPin => ({
  event: pin.eventType,
  id: pin.id,
  reading: readFuzzyDate(pin),
});

const pinData = (pins: ShownPin[]): FeatureCollection<Point> => ({
  features: pins.map(featureOf),
  type: 'FeatureCollection',
});

const pinFilters =
  (single: Single): Layer['filters'] =>
  (day, open, zoom) => {
    const here = single(day, zoom);
    const ring: ExpressionSpecification = [
      'all',
      spanFilter(day),
      here,
      ['==', ['get', 'id'], open ?? ''],
    ];

    const inferred: ExpressionSpecification = [
      'all',
      spanFilter(day),
      here,
      ['==', ['get', 'inferred'], true],
    ];

    return {
      pins: ['all', spanFilter(day), here],
      'pins-halo': ring,
      'pins-inferred': inferred,
      'pins-inferred-halo': inferred,
      'pins-selected': ring,
    };
  };

const STYLE_LAYERS: Layer['layers'] = [
  {
    id: 'pins-halo',
    paint: {
      'circle-color': 'transparent',
      'circle-radius': ringRadius(map.selected.halo),
      'circle-stroke-color': map.selected.halo.colour,
      'circle-stroke-opacity': map.selected.halo.opacity,
      'circle-stroke-width': map.selected.halo.width,
    },
    source: 'pins',
    type: 'circle',
  },
  // The ring of a Pin with an inferred Place (PIN-10): a white edge under the selection ring, and the dashed ring on the edge.
  {
    id: 'pins-inferred-halo',
    paint: {
      'circle-color': 'transparent',
      'circle-radius': ringRadius({
        radius: map.inferred.radius,
        width: map.inferred['halo-width'],
      }),
      'circle-stroke-color': map.inferred.halo,
      'circle-stroke-width': map.inferred['halo-width'],
    },
    source: 'pins',
    type: 'circle',
  },
  {
    id: 'pins-selected',
    paint: {
      'circle-color': 'transparent',
      'circle-radius': ringRadius(map.selected),
      'circle-stroke-color': map.selected.colour,
      'circle-stroke-width': map.selected.width,
    },
    source: 'pins',
    type: 'circle',
  },
  {
    id: 'pins-inferred',
    layout: {
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-image': RING_IMAGE,
    },
    paint: {
      'icon-color': map.inferred.colour,
      'icon-opacity': map.pin.opacity,
    },
    source: 'pins',
    type: 'symbol',
  },
  {
    id: 'pins',
    layout: {
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-image': ['concat', PREFIX, ['get', 'eventType']],
      'icon-size': ICON_SIZE,
    },
    paint: {
      'icon-color': map.pin.colour,
      'icon-halo-color': map.pin.halo,
      'icon-halo-width': map.pin['halo-width'],
      'icon-opacity': [
        'case',
        ['has', 'step'],
        map.pin['fuzzy-opacity'],
        map.pin.opacity,
      ],
    },
    source: 'pins',
    type: 'symbol',
  },
];

const pinMarkers = (
  { groups }: PinGroups,
  open: string | undefined,
  onOpen: (id: string) => void,
  onZoom: ZoomTo
) =>
  groups.map(({ key, middle, pins, zoomTo }) => ({
    key,
    node: createElement(PlaceMarker, {
      onOpen,
      pins: pins.map(fanPinOf),
      selected: pins.some(({ id }) => id === open),
      ...(zoomTo !== undefined && {
        onZoom: (keyboard: boolean) => onZoom(middle, zoomTo, keyboard),
      }),
    }),
    position: middle,
  }));

/** The key of the ocean group: fixed, so a change of the Map date changes only its count (MAP-04). */
const OCEAN_KEY = 'ocean';

/** The id of the open Pin while the ocean list is open. No Pin id can match it (PIN-10). */
export const OCEAN_ID = 'ocean';

/** The ocean group while an Unmapped pin shows on `day`: one marker at `OCEAN_POINT`. A press opens the list, as `onOpen(OCEAN_ID)`; it has its Selected look while `open` is `OCEAN_ID` (PIN-10). */
const oceanMarkers = (
  unmapped: { shown: Validity }[],
  day: Day,
  open: string | undefined,
  onOpen: (id: string) => void
) => {
  const count = unmapped.filter(({ shown }) => isCurrentOn(shown, day)).length;

  return count === 0
    ? []
    : [
        {
          key: OCEAN_KEY,
          node: createElement(OceanGroup, {
            count,
            onClick: () => onOpen(OCEAN_ID),
            selected: open === OCEAN_ID,
          }),
          position: OCEAN_POINT,
        },
      ];
};

/** `pinGroups` of `places`, kept for the last day and zoom. The next call with the same pair reuses the result. */
const memoGroups = (places: ShownPin[][]) => {
  let last: { day: Day; groups: PinGroups; zoom: number } | undefined;

  return (day: Day, zoom: number): PinGroups => {
    if (last?.day !== day || last.zoom !== zoom) {
      last = { day, groups: pinGroups(places, day, zoom), zoom };
    }

    return last.groups;
  };
};

/** The id of the "Pins" row, which the map shell reads to close the popup of a Pin that the row hides. */
export const PINS_LAYER_ID = 'pins';

/**
 * The "Pins" row: one symbol for each Pin of a single Place, at the position of its Place. A Pin
 * shows on its shown days (`shownDays`). Pins that would overlap show as one count marker with a
 * fan of its Pins (EXP-08, PIN-06): `pinGroups` groups them for the day and the zoom, and keeps the
 * result of the last pair, so the filters, the markers and the halos share one grouping.
 * The Map date only changes the filters and the markers, so the source holds every Pin once and
 * no request is sent (NFR-01). Two circles under the symbols draw the selection ring; their filter
 * keeps only the open Pin (PIN-02), so no ring shows while none is open.
 * `keep` drops the Pins that the filters hide (EXP-03): the source, the halos and the markers hold
 * the kept Pins only, so a Place with one kept Pin shows it alone. The row counts the kept Pins
 * that show on the day, of all Pins. `unmapped` holds the Unmapped pins: `keep` filters them too,
 * the row counts them, and one `OceanGroup` counts those that show on the day (PIN-10, EXP-03).
 */
export const pinsLayer = (
  mapPins: MapPin[],
  years: number = EVENT_WINDOW_YEARS,
  keep: (pin: UnmappedPin) => boolean = () => true,
  unmapped: UnmappedPin[] = []
): PinsLayer => {
  const pins = shownPins(mapPins.filter(keep), years);
  const places = groupByPlace(pins);
  const unplaced = shownPins(unmapped.filter(keep), years);
  const grouping = memoGroups(places);
  const single: Single = (day, zoom) => [
    'in',
    ['get', 'place'],
    ['literal', zoom === undefined ? [] : grouping(day, zoom).single],
  ];

  return {
    description: (day: Day) => {
      const count = [...pins, ...unplaced].filter(({ shown }) =>
        isCurrentOn(shown, day)
      ).length;

      return `${count} of ${mapPins.length + unmapped.length} shown on this date`;
    },
    filters: pinFilters(single),
    group: 'pins',
    icons: {
      ...Object.fromEntries(
        EVENT_ORDER.map(event => [`${PREFIX}${event}`, EVENT_PATHS[event]])
      ),
      [RING_IMAGE]: dashedRing(map.inferred),
    },
    id: PINS_LAYER_ID,
    label: 'Pins',
    layers: STYLE_LAYERS,
    markers: (day, open, onOpen, zoom, onZoom) => [
      ...pinMarkers(grouping(day, zoom), open, onOpen, onZoom),
      ...oceanMarkers(unplaced, day, open, onOpen),
    ],
    select: ['pins'],
    single,
    sources: { pins: { data: pinData(pins), type: 'geojson' } },
  };
};
