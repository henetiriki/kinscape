'use client';

import type {
  ErrorEvent,
  GeoJSONSource,
  MapSourceDataEvent,
  PointLike,
  RequestTransformFunction,
} from 'maplibre-gl';
import type { ReactNode, Ref, RefObject } from 'react';

import {
  Map as MapLibreMap,
  Marker,
  ScaleControl,
  setWorkerUrl,
} from 'maplibre-gl';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import 'maplibre-gl/dist/maplibre-gl.css';

import type { ClickPoint } from '@ks/app/components/overlays/types';
import type {
  Layer,
  LayerId,
  LoadState,
  MapHandle,
  OpenPin,
  Padding,
  ZoomLimits,
  ZoomTo,
} from '@ks/features/map/types';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';

import { motionMs } from '@ks/design/tokens.generated.ts';
import { pageFetch } from '@ks/features/map/components/pageFetch';
import { iconImage } from '@ks/features/map/icons';
import {
  BASEMAP_IMAGES,
  buildStyle,
  imagesOf,
  isBasemapImage,
  isDrawn,
  loadParts,
} from '@ks/features/map/style';
import { hatchImage } from '@ks/lib/domain/map/hatch.mts';
import {
  FIRST_VIEW,
  MAX_BOUNDS,
  MAX_ZOOM,
  ZOOM_TOLERANCE,
} from '@ks/lib/domain/map/view.mts';
import { coverZoom } from '@ks/lib/domain/map/zoom.mts';

// MapLibre looks for its worker next to its own module, which the bundle moves.
setWorkerUrl(
  new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href
);

const MIN_ZOOM = 3;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/**
 * The map events that a marker keeps to itself. A drag or a pinch can still start on a marker,
 * because the map gets its mouse and touch events.
 */
const MAP_EVENTS = ['click', 'dblclick'] as const;

/** The callbacks and the pick list from the latest render, which the map events read. */
type Latest = {
  lookup?: Omit<LookupSource, 'id'>;
  onEmptyClick?: (point: ClickPoint) => void;
  onLoad?: (state: LoadState) => void;
  onOpenPin?: (id: string) => void;
  onOpenPoint?: (point: Point) => void;
  onZoomLimits?: (limits: ZoomLimits) => void;
  select: string[];
};

type LatestRef = RefObject<Latest>;

/** A source whose data the app reads once the source has loaded, such as the Boundary versions for a point lookup. */
type LookupSource = {
  /** Counts the loads of the source after a failed one. A new count reads the data again, once the source has loaded. */
  attempt: number;
  id: string;
  /** Called once with the data that the source holds. */
  onData: (data: GeoJSON.GeoJSON) => void;
  /** Called if the source fails to load or to give its data. */
  onError: () => void;
};

type MapRef = RefObject<MapLibreMap | null>;
type Placed = { element: HTMLElement; key: string; node: ReactNode };
type Point = { x: number; y: number } | null;

const useLatest = ({
  layers,
  lookupSource,
  onEmptyClick,
  onLoad,
  onOpenPin,
  onOpenPoint,
  onZoomLimits,
}: Pick<
  Parameters<typeof MapView>[0],
  | 'layers'
  | 'lookupSource'
  | 'onEmptyClick'
  | 'onLoad'
  | 'onOpenPin'
  | 'onOpenPoint'
  | 'onZoomLimits'
>) => {
  const latest = useRef<Latest>({ select: [] });

  useEffect(() => {
    latest.current = {
      lookup: lookupSource,
      onEmptyClick,
      onLoad,
      onOpenPin,
      onOpenPoint,
      onZoomLimits,
      select: layers.flatMap(layer => layer.select ?? []),
    };
  });

  return latest;
};

/** Eases the map to `position` at `zoom`, with no animation under reduced motion. */
const easeToZoom = (
  current: MapLibreMap,
  position: [number, number],
  zoom: number
) => {
  const reduced = window.matchMedia(REDUCED_MOTION).matches;

  current.easeTo({
    center: position,
    ...(reduced ? { duration: 0 } : {}),
    zoom,
  });
};

/**
 * The press of a group marker (EXP-08): eases the map to the group at its zoom. After a press by
 * keyboard, the marker goes when the group splits, so the focus goes to the map first (D8).
 */
const useZoomTo = (map: MapRef): ZoomTo => {
  // One function for the life of the view: the markers effect lists it, so a new one would rerun it.
  const [zoomTo] = useState((): ZoomTo => (position, zoom, keyboard) => {
    const current = map.current;

    /* v8 ignore next -- a marker exists only while the map does; the guard only narrows the type */
    if (!current) return;

    if (keyboard) current.getCanvas().focus();

    easeToZoom(current, position, zoom);
  });

  return zoomTo;
};

const useMapHandle = (handle: Ref<MapHandle> | undefined, map: MapRef) => {
  useImperativeHandle(handle, () => ({
    centreOn: (position, onEnd, zoom = MAX_ZOOM) => {
      const current = map.current;

      /* v8 ignore next -- the handle exists only while MapView is mounted, and the effect has created the map by then; the guard only narrows the type */
      if (!current) return;

      if (onEnd) current.once('moveend', onEnd);

      easeToZoom(current, position, zoom);
    },
    fit: () => {
      // The map's own padding (set below) already leaves the free area; more would shift the view.
      map.current?.fitBounds(FIRST_VIEW);
    },
    reload: id => {
      const source = map.current?.getSource<GeoJSONSource>(id);

      // `serialize` gives the URL that the source loaded from.
      if (source) source.setData(source.serialize().data as string);
    },
    zoomIn: () => {
      map.current?.zoomIn();
    },
    zoomOut: () => {
      map.current?.zoomOut();
    },
  }));
};

type Initial = Pick<
  Parameters<typeof MapView>[0],
  'layers' | 'mapDay' | 'padding' | 'pageFetched' | 'visible'
>;

const createMap = (
  container: HTMLElement,
  initial: Initial,
  transformRequest: RequestTransformFunction
) =>
  new MapLibreMap({
    attributionControl: false,
    bounds: FIRST_VIEW,
    container,
    // MapLibre has one fade for every symbol layer, so the Pin glyphs fade with the names.
    fadeDuration: window.matchMedia(REDUCED_MOTION).matches
      ? 0
      : motionMs.label,
    fitBoundsOptions: { padding: initial.padding },
    maxBounds: MAX_BOUNDS,
    maxZoom: MAX_ZOOM,
    minZoom: MIN_ZOOM,
    style: buildStyle(initial.mapDay, initial.layers, initial.visible),
    transformRequest,
  });

// The bounds clamp zoom out above `MIN_ZOOM` on a large window; the card must know the real limit.
const reportLimits = (
  created: MapLibreMap,
  container: RefObject<HTMLDivElement | null>,
  latest: LatestRef
) => {
  const element = container.current;

  /* v8 ignore next -- the container outlives the map; the guard only narrows the type */
  if (!element) return;

  created.setMinZoom(
    Math.max(
      MIN_ZOOM,
      coverZoom(MAX_BOUNDS, element.clientWidth, element.clientHeight)
    )
  );

  const zoom = created.getZoom();

  latest.current.onZoomLimits?.({
    atMax: zoom >= MAX_ZOOM - ZOOM_TOLERANCE,
    atMin: zoom <= created.getMinZoom() + ZOOM_TOLERANCE,
  });
};

// MapLibre throws this from `queryRenderedFeatures` when a tile's feature index is older than its
// data, for a short time after a data change. `e2e/map-points.ts` reads again for the same reason.
const STALE = Symbol('stale feature index');
const STALE_ERROR = 'feature index out of bounds';
const PICK_FRAMES = 10;

type Hit = ReturnType<MapLibreMap['queryRenderedFeatures']>[number];

const pickAt = (
  created: MapLibreMap,
  point: PointLike,
  layers: string[]
): Hit | typeof STALE | undefined => {
  if (layers.length === 0) return undefined;

  try {
    return created.queryRenderedFeatures(point, { layers })[0];
  } catch (error) {
    if (error instanceof Error && error.message.includes(STALE_ERROR)) {
      return STALE;
    }

    throw error;
  }
};

// A click on a pickable feature opens it; a click that picks none is a click on empty map.
// A stale index asks again on each next frame, then drops the click. A newer click also drops it,
// so an older click never replaces what the newer one opened.
const onMapClick = (created: MapLibreMap, latest: LatestRef) => {
  let clicks = 0;

  created.on('click', ({ lngLat, point }) => {
    const click = ++clicks;
    const open = (asks: number, at: PointLike) => {
      const hit = pickAt(created, at, latest.current.select);

      if (hit === STALE) {
        if (asks < PICK_FRAMES) {
          requestAnimationFrame(() => {
            if (click === clicks) open(asks + 1, created.project(lngLat));
          });
        }
      } else if (hit) {
        latest.current.onOpenPin?.(String(hit.properties.id));
      } else {
        latest.current.onEmptyClick?.({
          latitude: lngLat.lat,
          longitude: lngLat.lng,
        });
      }
    };

    open(1, point);
  });
};

const useCreateMap = (
  containerRef: RefObject<HTMLDivElement | null>,
  mapRef: MapRef,
  loadedRef: RefObject<boolean>,
  initialArgs: Initial,
  latestRef: LatestRef,
  setZoom: (zoom: number) => void
) => {
  // The first style uses the values from the first render; later changes go through the effects.
  const initial = useRef(initialArgs);

  useEffect(() => {
    /* v8 ignore next -- React sets the ref before effects run; the guard only narrows the type */
    if (!containerRef.current) return;

    const { layers, pageFetched = [] } = initial.current;
    const files = pageFetch(layers, pageFetched);
    const created = createMap(
      containerRef.current,
      initial.current,
      files.transformRequest
    );

    files.watch(created);
    created.addControl(new ScaleControl());
    created.once('load', () => {
      loadedRef.current = true;
    });

    const report = () => reportLimits(created, containerRef, latestRef);
    // The groups of Pins follow the zoom when it stops, so a pan changes none (EXP-08 D7).
    const reportZoom = () => {
      report();
      setZoom(created.getZoom());
    };

    created.on('zoomend', reportZoom);
    created.on('resize', report);
    created.once('load', reportZoom);
    onMapClick(created, latestRef);
    mapRef.current = created;

    // Only builds made for the browser tests (NEXT_PUBLIC_E2E=1) expose the map.
    if (process.env.NEXT_PUBLIC_E2E === '1') {
      (window as unknown as { kinscapeMap?: MapLibreMap }).kinscapeMap =
        created;
    }

    return () => created.remove();
  }, [containerRef, latestRef, loadedRef, mapRef, setZoom]);
};

const usePadding = (map: MapRef, padding: Padding) => {
  const { bottom, left, right, top } = padding;

  useEffect(() => {
    // The form changed (a rotation, a resize): keep the centre in the free area.
    /* v8 ignore next -- the effect above has created the map by now; the guard only narrows the type */
    if (!map.current) return;

    map.current.setPadding({ bottom, left, right, top });
  }, [bottom, left, map, right, top]);
};

const sendData = (
  current: MapLibreMap,
  layers: Layer[],
  sent: WeakSet<object>
) => {
  for (const layer of layers) {
    for (const [id, source] of Object.entries(layer.sources)) {
      if (
        source.type === 'geojson' &&
        typeof source.data === 'object' &&
        !sent.has(source.data)
      ) {
        sent.add(source.data);
        (current.getSource(id) as GeoJSONSource).setData(source.data);
      }
    }
  }
};

// Runs `work` now if the style is up, else on `load`. `load` fires once. After it, isStyleLoaded()
// is false while tiles reload, so it can't gate later changes.
const whenLoaded = (
  current: MapLibreMap,
  loaded: RefObject<boolean>,
  work: () => void
) => {
  if (loaded.current || current.isStyleLoaded()) {
    work();

    return;
  }

  current.once('load', work);

  return () => {
    current.off('load', work);
  };
};

// A pick of the Event window or a filter change rebuilds the Pins source, and `MapShell` marked the
// change. The measure runs from that mark to the next idle frame. The first value is no change, so
// it measures nothing.
const useRedrawTiming = (
  map: MapRef,
  value: unknown,
  name: 'event-window' | 'filter'
) => {
  const last = useRef(value);

  useEffect(() => {
    if (last.current === value) return;

    last.current = value;
    map.current?.once('idle', () => {
      performance.measure(`${name}-redraw`, `${name}-change`);
    });
  }, [map, name, value]);
};

// A Map date change must not reload a source (NFR-01), so each data object goes to its source once.
const useSourceData = (
  map: MapRef,
  loaded: RefObject<boolean>,
  layers: Layer[]
) => {
  // The data objects the map already holds: those the first style was built with.
  const [sent] = useState(
    () =>
      new WeakSet<object>(
        layers.flatMap(layer =>
          Object.values(layer.sources).flatMap(source =>
            source.type === 'geojson' && typeof source.data === 'object'
              ? [source.data]
              : []
          )
        )
      )
  );

  useEffect(() => {
    const current = map.current;

    /* v8 ignore next -- the effect above has created the map by now; the guard only narrows the type */
    if (!current) return;

    return whenLoaded(current, loaded, () => sendData(current, layers, sent));
  }, [layers, loaded, map, sent]);
};

// The data of the lookup source goes to `onData` once, after the source loads. This reads the data
// that MapLibre already holds, so it makes no request (NFR-01). A failed source calls `onError`.
const useLookup = (
  map: MapRef,
  loaded: RefObject<boolean>,
  latest: LatestRef,
  lookup: LookupSource | undefined
) => {
  const id = lookup?.id;
  const attempt = lookup?.attempt ?? 0;

  useEffect(() => {
    const current = map.current;

    /* v8 ignore next -- the effect above has created the map by now; the guard only narrows the type */
    if (!current || id === undefined) return;

    let done = false;
    const fail = () => {
      if (!done) {
        done = true;
        latest.current.lookup?.onError();
      }
    };
    // MapLibre adds `sourceId` to the error event of a source; its type does not list it.
    const onError = (event: ErrorEvent) => {
      if ((event as { sourceId?: string } & ErrorEvent).sourceId === id) fail();
    };
    const read = () => {
      (current.getSource(id) as GeoJSONSource).getData().then(data => {
        if (!done) {
          done = true;
          latest.current.lookup?.onData(data);
        }
      }, fail);
    };

    // After a retry the source still holds its old data until `setData` loads the file again.
    const onLoaded = (event: MapSourceDataEvent) => {
      if (event.sourceId === id && event.isSourceLoaded) {
        current.off('sourcedata', onLoaded);
        read();
      }
    };

    current.on('error', onError);

    let stop: (() => void) | undefined;

    if (attempt === 0) {
      stop = whenLoaded(current, loaded, read);
    } else {
      current.on('sourcedata', onLoaded);
    }

    return () => {
      done = true;
      current.off('error', onError);
      current.off('sourcedata', onLoaded);
      stop?.();
    };
  }, [attempt, id, latest, loaded, map]);
};

/** Marks a file of the first load as done, and as failed if `failed` is true. `useLoadSteps` sets it; the image resolver calls it. */
type StepRef = RefObject<
  ((part: string, failed?: boolean) => void) | undefined
>;

/** True if the first page of the browser is the map page `/`, with any query (NFR-02). */
const isDirectOpen = () => {
  const [entry] = performance.getEntriesByType('navigation');

  return !!entry && new URL(entry.name).pathname === '/';
};

// The time of the first load ends where the card ends: the `first-load` measure runs from the page
// request (time 0) to 'ready'. It is only for a direct open, for a load with no failed file, and once.
const measureFirstLoad = () => {
  if (performance.getEntriesByName('first-load').length > 0) return;

  if (isDirectOpen()) performance.measure('first-load');
};

// A file is done on its first load or its first error. `onLoad` gets the count after each file, then
// 'ready' on the first idle frame after the last: by then the labels have their glyphs. With no
// `onLoad` at mount, the hook listens for nothing. 'ready' records the `first-load` measure, unless a
// file failed.
const useLoadSteps = (
  map: MapRef,
  latest: LatestRef,
  layers: Layer[],
  stepRef: StepRef
) => {
  const [parts] = useState(() => loadParts(layers));

  useEffect(() => {
    const current = map.current;

    /* v8 ignore next -- the effect above has created the map by now; the guard only narrows the type */
    if (!current || !latest.current.onLoad) return;

    const done = new Set<string>();
    let failed = false;
    const mark = (part: string, partFailed = false) => {
      if (!parts.includes(part)) return;

      if (partFailed) failed = true;

      if (done.has(part)) return;

      done.add(part);
      latest.current.onLoad?.({ done: done.size, total: parts.length });
    };
    const onSource = ({ isSourceLoaded, sourceId }: MapSourceDataEvent) => {
      if (isSourceLoaded) mark(sourceId);
    };
    const onError = (event: ErrorEvent) => {
      const id = (event as { sourceId?: string } & ErrorEvent).sourceId ?? '';

      mark(id, true);
      // No layer draws from a failed source, so the resolver never gets a request for its images.
      imagesOf(id).forEach(image => mark(image, true));
    };
    const onIdle = () => {
      if (done.size < parts.length) return;

      current.off('idle', onIdle);
      latest.current.onLoad?.('ready');

      if (!failed) measureFirstLoad();
    };

    stepRef.current = mark;
    current.on('sourcedata', onSource);
    current.on('error', onError);
    current.on('idle', onIdle);

    return () => {
      stepRef.current = undefined;
      current.off('sourcedata', onSource);
      current.off('error', onError);
      current.off('idle', onIdle);
    };
  }, [latest, map, parts, stepRef]);
};

type BasemapPicture = Awaited<ReturnType<MapLibreMap['loadImage']>>['data'];

// One tile pixel is one CSS pixel at each zoom and on each screen, so `pixelRatio` is 1.
const addBasemapImage = async (
  current: MapLibreMap,
  loads: Map<string, Promise<BasemapPicture | undefined>>,
  id: keyof typeof BASEMAP_IMAGES
) => {
  const load =
    loads.get(id) ??
    current.loadImage(BASEMAP_IMAGES[id]).then(
      ({ data }) => data,
      () => undefined
    );

  loads.set(id, load);

  const data = await load;

  // Each call that waited for the one load comes here, and only the first adds the image.
  if (data && !current.hasImage(id)) {
    current.addImage(id, data, { pixelRatio: 1 });
  }

  return !!data;
};

// A symbol asks for its image by id; the layer that names the id draws it. The resolver runs
// before the tile is laid out, so the first draw already has the icon (`styleimagemissing` fires
// after the layout, which leaves the symbol out).
const useIconResolver = (map: MapRef, layers: Layer[], stepRef: StepRef) => {
  // One request for each basemap image and map, kept as a promise. A failed load stays failed, so
  // the resolver sends no second request and adds nothing.
  const loads = useRef(new Map<string, Promise<BasemapPicture | undefined>>());

  useEffect(() => {
    const current = map.current;

    /* v8 ignore next -- the effect above has created the map by now; the guard only narrows the type */
    if (!current) return;

    current.setMissingStyleImageResolver(async id => {
      if (isBasemapImage(id)) {
        const added = await addBasemapImage(current, loads.current, id);

        stepRef.current?.(id, !added);

        return;
      }

      const ratio = window.devicePixelRatio;
      const hatch = layers.map(layer => layer.patterns?.[id]).find(Boolean);

      // A fill pattern is a plain image, not an SDF one: the stripes keep their colour.
      if (hatch) {
        current.addImage(id, hatchImage(hatch, ratio), { pixelRatio: ratio });

        return;
      }

      const path = layers.map(layer => layer.icons?.[id]).find(Boolean);

      if (path === undefined) return;

      current.addImage(id, iconImage(path, ratio), {
        pixelRatio: ratio,
        sdf: true,
      });
    });

    return () => {
      current.setMissingStyleImageResolver(null);
    };
  }, [layers, map, stepRef]);
};

/** What the layers hold: the data, the icons, the first load and the measures of an Event window pick and a filter change. */
const useLayerData = (
  map: MapRef,
  { latest, loaded }: { latest: LatestRef; loaded: RefObject<boolean> },
  layers: Layer[],
  changes: { eventWindow: number | undefined; filterValue: unknown }
) => {
  const stepRef: StepRef = useRef(undefined);

  useRedrawTiming(map, changes.eventWindow, 'event-window');
  useRedrawTiming(map, changes.filterValue, 'filter');
  useSourceData(map, loaded, layers);
  useLoadSteps(map, latest, layers, stepRef);
  useIconResolver(map, layers, stepRef);
};

type View = {
  layers: Layer[];
  mapDay: Day;
  onZoom: ZoomTo;
  openId: string | undefined;
  visible: Partial<Record<LayerId, boolean>>;
  /** The zoom when the map last stopped; none before the map loads. */
  zoom: number | undefined;
};

const applyFilters = (
  current: MapLibreMap,
  { layers, mapDay, openId, visible, zoom }: View
) => {
  for (const layer of layers) {
    const filters = layer.filters(mapDay, openId, zoom);

    for (const part of layer.layers) {
      current.setFilter(part.id, filters[part.id] ?? null);
      current.setLayoutProperty(
        part.id,
        'visibility',
        isDrawn(layer, visible, part) ? 'visible' : 'none'
      );
    }
  }
};

const syncMarkers = (
  current: MapLibreMap,
  markers: Map<string, Marker>,
  wanted: ReturnType<NonNullable<Layer['markers']>>
): Placed[] => {
  const keys = new Set(wanted.map(({ key }) => key));

  for (const [key, marker] of markers) {
    if (!keys.has(key)) {
      marker.remove();
      markers.delete(key);
    }
  }

  return wanted.map(({ key, node, position }) => {
    let marker = markers.get(key);

    // A group keeps its key while its middle moves with the Map date and the zoom.
    marker?.setLngLat(position);

    if (!marker) {
      const element = document.createElement('div');

      // An HTML marker handles its own clicks. A fold can remove the clicked element before
      // the event reaches the map. The map would then read a click on empty map, so it never
      // gets the click. Pointer events still bubble, so a tap on another marker folds a fan.
      for (const type of MAP_EVENTS) {
        element.addEventListener(type, event => event.stopPropagation());
      }

      marker = new Marker({ element }).setLngLat(position).addTo(current);
      markers.set(key, marker);
    }

    return { element: marker.getElement(), key, node };
  });
};

/** The filters, the layer visibility and the markers follow the Map date, the open Pin and the toggles. */
const useFiltersAndMarkers = (
  map: MapRef,
  loaded: RefObject<boolean>,
  latest: LatestRef,
  view: View
) => {
  const { layers, mapDay, onZoom, openId, visible, zoom } = view;
  /** The Map date that the last NFR-01 timing started for. */
  const timedDay = useRef<Day>(undefined);
  /** The MapLibre marker of each layer marker on the map, by its key. */
  const markers = useRef(new Map<string, Marker>());
  /** What each marker element draws: React renders it there through a portal. */
  const [placed, setPlaced] = useState<Placed[]>([]);

  useEffect(() => {
    const current = map.current;

    /* v8 ignore next -- the effect above has created the map by now; the guard only narrows the type */
    if (!current) return;

    const apply = () => {
      // NFR-01: from the Map date change to the next idle frame. An open Pin or a layer toggle is no date change.
      if (timedDay.current !== mapDay) {
        timedDay.current = mapDay;
        performance.mark('map-date-change');
        current.once('idle', () => {
          performance.measure('map-date-redraw', 'map-date-change');
        });
      }

      applyFilters(current, { layers, mapDay, onZoom, openId, visible, zoom });

      // The markers change after the mark, so the NFR-01 timing covers them too. Without a zoom
      // the groups are not known, so no marker shows.
      const wanted =
        zoom === undefined
          ? []
          : layers
              .filter(layer => isDrawn(layer, visible))
              .flatMap(
                layer =>
                  layer.markers?.(
                    mapDay,
                    openId,
                    id => latest.current.onOpenPin?.(id),
                    zoom,
                    onZoom
                  ) ?? []
              );

      setPlaced(syncMarkers(current, markers.current, wanted));
    };

    return whenLoaded(current, loaded, apply);
  }, [latest, layers, loaded, map, mapDay, onZoom, openId, visible, zoom]);

  return placed;
};

// The popup follows its Pin, or the clicked position when no Pin is open: the hook reads the point
// again after each move, pan, zoom and resize.
const useOpenPoint = (
  map: MapRef,
  latest: LatestRef,
  open?: OpenPin,
  clicked?: [number, number]
) => {
  const followed = open?.position ?? clicked;
  const following = followed !== undefined;
  const [openLongitude, openLatitude] = followed ?? [0, 0];

  useEffect(() => {
    const current = map.current;

    /* v8 ignore next -- the effect above has created the map by now; the guard only narrows the type */
    if (!current) return;

    if (!following) {
      latest.current.onOpenPoint?.(null);

      return;
    }

    const report = () => {
      const { x, y } = current.project([openLongitude, openLatitude]);

      latest.current.onOpenPoint?.({ x, y });
    };

    report();
    current.on('move', report);

    return () => {
      current.off('move', report);
    };
  }, [following, latest, map, openLatitude, openLongitude]);
};

type MapViewProps = {
  /** The longitude and latitude of the click popup. `onOpenPoint` follows it when no Pin is open. */
  clicked?: [number, number];
  /** The Event window in years. A change starts the `event-window-redraw` measure, from the mark that the pick set. */
  eventWindow?: number;
  /** The value of the filters. A change starts the `filter-redraw` measure, from the mark that `MapShell` set. */
  filterValue?: unknown;
  /** `MapView` fills it with the zoom calls once the map exists. */
  handle?: Ref<MapHandle>;
  /** The layers the map draws; the Map date filters each and `visible` shows or hides them. */
  layers: Layer[];
  /** A source of `layers` whose data `onData` gets once, after the source loads. */
  lookupSource?: LookupSource;
  mapDay: Day;
  /** A click that picks no feature, with its point. */
  onEmptyClick?: (point: ClickPoint) => void;
  /** The first load: the count of files that have loaded after each file, then `'ready'` once. Read at mount: with none, the view listens for nothing. */
  onLoad?: (state: LoadState) => void;
  /** A click on a feature of a layer's `select` ids, with the feature's `id` property. */
  onOpenPin?: (id: string) => void;
  /** The pixel point of the open Pin, or of `clicked` when no Pin is open, now and after each move; `null` when neither is set. */
  onOpenPoint?: (point: { x: number; y: number } | null) => void;
  /** `MapView` calls it on load and after each zoom and resize, with whether the zoom is at a limit. */
  onZoomLimits?: (limits: ZoomLimits) => void;
  /** The Pin whose popup is open. Its id goes to each layer's filters. */
  open?: OpenPin;
  /** The free map area: it fits the first view, and the centre stays inside it. The first value is read at creation. */
  padding: Padding;
  /** The ids of the sources of `layers` whose file the page fetches itself, so that its early request serves it. Read at creation. */
  pageFetched?: string[];
  /** Each layer is on unless its entry is `false`. */
  visible: Partial<Record<LayerId, boolean>>;
};

export const MapView = ({
  clicked,
  eventWindow,
  filterValue,
  handle,
  layers,
  lookupSource,
  mapDay,
  onEmptyClick,
  onLoad,
  onOpenPin,
  onOpenPoint,
  onZoomLimits,
  open,
  padding,
  pageFetched,
  visible,
}: MapViewProps) => {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const loaded = useRef(false);
  const latest = useLatest({
    layers,
    lookupSource,
    onEmptyClick,
    onLoad,
    onOpenPin,
    onOpenPoint,
    onZoomLimits,
  });
  const initial = { layers, mapDay, padding, pageFetched, visible };
  const [zoom, setZoom] = useState<number>();
  const onZoom = useZoomTo(map);

  useMapHandle(handle, map);
  useCreateMap(container, map, loaded, initial, latest, setZoom);
  usePadding(map, padding);
  useLayerData(map, { latest, loaded }, layers, { eventWindow, filterValue });
  useLookup(map, loaded, latest, lookupSource);

  const view = { layers, mapDay, onZoom, openId: open?.id, visible, zoom };
  const placed = useFiltersAndMarkers(map, loaded, latest, view);

  useOpenPoint(map, latest, open, clicked);

  return (
    <>
      <div className='map' ref={container} />
      {placed.map(({ element, key, node }) => createPortal(node, element, key))}
    </>
  );
};
