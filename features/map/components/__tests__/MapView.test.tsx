import type { RequestTransformFunction } from 'maplibre-gl';
import type { ReactElement } from 'react';

import { act, fireEvent, render, within } from '@testing-library/react';
import { createRef, useLayoutEffect } from 'react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';

import type { buildStyle } from '@ks/features/map/style';
import type { Layer, MapHandle, ZoomTo } from '@ks/features/map/types';

import { stubMedia } from '@ks/__tests__/dom-stand-ins';
import { map, motionMs } from '@ks/design/tokens.generated.ts';
import { testLayer } from '@ks/features/map/__tests__/test-layer';
import { districtLayer } from '@ks/features/map/layers/districts';
import { polityLayer } from '@ks/features/map/layers/polities';
import { hatchImage } from '@ks/lib/domain/map/hatch.mts';

const maplibre = vi.hoisted(() => {
  const canvasFocus = vi.fn();
  const source = {
    getData: vi.fn(),
    serialize: vi.fn(() => ({ data: '/map/polities.geojson' })),
    setData: vi.fn(),
  };
  const NAMES = [
    'addControl',
    'addImage',
    'easeTo',
    'fitBounds',
    'loadImage',
    'off',
    'on',
    'once',
    'remove',
    'setFilter',
    'setLayoutProperty',
    'setMinZoom',
    'setMissingStyleImageResolver',
    'setPadding',
    'zoomIn',
    'zoomOut',
  ] as const;
  const map = {
    // The methods that give the view nothing.
    ...(Object.fromEntries(NAMES.map(name => [name, vi.fn()])) as Record<
      (typeof NAMES)[number],
      ReturnType<typeof vi.fn>
    >),
    getCanvas: vi.fn(() => ({ focus: canvasFocus })),
    getMinZoom: vi.fn(() => 3),
    getSource: vi.fn(() => source),
    getZoom: vi.fn(() => 5),
    hasImage: vi.fn(() => false),
    isStyleLoaded: vi.fn(() => true),
    project: vi.fn(() => ({ x: 0, y: 0 })),
    queryRenderedFeatures: vi.fn(() => [] as unknown[]),
  };

  const markers: {
    element: HTMLElement;
    lngLat?: [number, number];
    remove: ReturnType<typeof vi.fn<() => void>>;
  }[] = [];

  return {
    canvasFocus,
    Map: vi.fn(
      class {
        static {
          Object.assign(this.prototype, map);
        }
      }
    ),
    map,
    Marker: vi.fn(
      class {
        element: HTMLElement;
        entry: (typeof markers)[number];

        // eslint-disable-next-line no-restricted-syntax -- MapLibre news a Marker, so the fake is a class with a constructor
        constructor({ element }: { element: HTMLElement }) {
          this.element = element;
          this.entry = { element, remove: vi.fn<() => void>() };
          markers.push(this.entry);
        }

        addTo = () => this;
        getElement = () => this.element;
        remove = () => this.entry.remove();
        setLngLat = (lngLat: [number, number]) => {
          this.entry.lngLat = lngLat;

          return this;
        };
      }
    ),
    markers,
    ScaleControl: vi.fn(),
    setWorkerUrl: vi.fn(),
    source,
  };
});

vi.mock('maplibre-gl', () => maplibre);
vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}));
vi.mock('@ks/features/map/icons', () => ({
  iconImage: vi.fn((path: string, ratio: number) => ({
    data: new Uint8ClampedArray(4),
    height: ratio,
    width: path.length,
  })),
}));

import { MapView } from '@ks/features/map/components/MapView';
import { iconImage } from '@ks/features/map/icons';
import { asDay } from '@ks/lib/domain/boundaries/model.mts';
import { FIRST_VIEW, MAX_BOUNDS } from '@ks/lib/domain/map/view.mts';
import { coverZoom } from '@ks/lib/domain/map/zoom.mts';

const FIVE = asDay(5);
const NINE = asDay(9);
const padding = { bottom: 204, left: 368, right: 24, top: 88 };
const phonePadding = { bottom: 152, left: 16, right: 16, top: 144 };
const layers = [polityLayer];
const POLITY_IDS = [
  'polity-fills',
  'polity-hatch',
  'polity-borders',
  'polity-borders-low',
  'polity-labels',
];

const on = {};
const off = { [polityLayer.id]: false };
const TEST_IDS = testLayer.layers.map(layer => layer.id);

// Recorded at import time, before any test can clear the mock.
const [workerUrl] = maplibre.setWorkerUrl.mock.calls[0];

// A MapView in the default state. `props` changes any prop.
const mapView = (props: Partial<Parameters<typeof MapView>[0]> = {}) => (
  <MapView
    layers={layers}
    mapDay={FIVE}
    padding={padding}
    visible={on}
    {...props}
  />
);

// A MapView in the default state, and the handle that it fills.
const mountedHandle = () => {
  const handle = createRef<MapHandle>();

  render(mapView({ handle }));

  return handle;
};

// A MapView of the default layers and padding.
const viewAt = (mapDay = FIVE, visible: Record<string, boolean> = on) =>
  mapView({ mapDay, visible });

// Renders the map, then runs the first handler that it registers with `on`: the zoom report.
const reportAfterRender = () => {
  render(viewAt());

  const [, report] = maplibre.map.on.mock.calls[0];

  report();
};

const visibilityCalls = (
  visibility: 'none' | 'visible',
  ids: string[] = POLITY_IDS
) => ids.map(id => [id, 'visibility', visibility]);

// The map fires `load` once, when its style and its first tiles are there.
const fireLoad = () => {
  for (const [event, onLoad] of maplibre.map.once.mock.calls) {
    if (event === 'load') onLoad();
  }
};

const filterCallsOnNine = () =>
  POLITY_IDS.map(id => [id, polityLayer.filters(NINE)[id]]);

// Moves the Map date to day 9, and gives the filters that the map then gets.
const callsAfterMoveToNine = (rerender: (ui: ReactElement) => void) => {
  maplibre.map.setFilter.mockClear();
  rerender(viewAt(NINE));

  return maplibre.map.setFilter.mock.calls;
};

// The browser asks for reduced motion, or not. Only the reduced-motion query matches.
const stubReduced = (reduced: boolean) => {
  onTestFinished(
    stubMedia(((query: string) => ({
      matches: reduced && query === '(prefers-reduced-motion: reduce)',
    })) as unknown as Window['matchMedia'])
  );
};

describe('MapView', () => {
  beforeEach(() => {
    for (const fn of Object.values(maplibre.map)) fn.mockClear();
    maplibre.source.setData.mockClear();
    maplibre.source.getData.mockReset();
    maplibre.Map.mockClear();
    maplibre.map.isStyleLoaded.mockReturnValue(true);
  });

  it('points MapLibre at its worker file', () => {
    expect(workerUrl).toContain('maplibre-gl-worker.mjs');
  });

  it('opens on South Africa, Lesotho and eSwatini and keeps panning bounded', () => {
    const { container } = render(viewAt());

    expect(maplibre.Map).toHaveBeenCalledWith(
      expect.objectContaining({
        attributionControl: false,
        bounds: FIRST_VIEW,
        // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the MapLibre container is a div with no role
        container: container.querySelector('.map'),
        maxBounds: MAX_BOUNDS,
        maxZoom: 10,
        minZoom: 3,
      })
    );
    // The first view sits inside the bounds the user can pan within.
    expect(FIRST_VIEW[0][0]).toBeGreaterThan(MAX_BOUNDS[0][0]);
    expect(FIRST_VIEW[0][1]).toBeGreaterThan(MAX_BOUNDS[0][1]);
    expect(FIRST_VIEW[1][0]).toBeLessThan(MAX_BOUNDS[1][0]);
    expect(FIRST_VIEW[1][1]).toBeLessThan(MAX_BOUNDS[1][1]);
  });

  describe('label fade', () => {
    // NFR-01
    it('fades the names for the motion.label time', () => {
      stubReduced(false);
      render(viewAt());

      expect(motionMs.label).toBe(80);
      expect(maplibre.Map).toHaveBeenCalledWith(
        expect.objectContaining({ fadeDuration: motionMs.label })
      );
    });

    // NFR-01
    it('does not fade the names under reduced motion', () => {
      stubReduced(true);
      render(viewAt());

      expect(maplibre.Map).toHaveBeenCalledWith(
        expect.objectContaining({ fadeDuration: 0 })
      );
    });
  });

  it('builds the style for the Map date and layer state it first renders with', () => {
    render(viewAt(FIVE, off));

    const [[options]] = maplibre.Map.mock.calls as unknown as [
      [{ style: ReturnType<typeof buildStyle> }],
    ];

    expect(options.style.sources.polities).toBeDefined();
    expect(
      options.style.layers.find(layer => layer.id === 'polity-fills')
    ).toMatchObject({
      filter: polityLayer.filters(FIVE)['polity-fills'],
      layout: { visibility: 'none' },
    });
  });

  // NFR-05
  it('fits the first view into the free area of the screen it is on', () => {
    render(viewAt());

    expect(maplibre.Map).toHaveBeenCalledWith(
      expect.objectContaining({ fitBoundsOptions: { padding } })
    );

    maplibre.Map.mockClear();
    render(mapView({ padding: phonePadding }));

    expect(maplibre.Map).toHaveBeenCalledWith(
      expect.objectContaining({
        fitBoundsOptions: { padding: phonePadding },
      })
    );
  });

  it('moves the padding when the free area changes', () => {
    const { rerender } = render(viewAt());

    expect(maplibre.map.setPadding).toHaveBeenLastCalledWith(padding);
    rerender(mapView({ padding: phonePadding }));
    expect(maplibre.map.setPadding).toHaveBeenLastCalledWith(phonePadding);
  });

  it('adds only the scale control: the zoom card replaces the navigation control', () => {
    render(viewAt());

    expect(maplibre.map.addControl).toHaveBeenCalledOnce();
    expect(maplibre.ScaleControl).toHaveBeenCalledOnce();
  });

  // MAP-01
  it('drives the map through its handle', () => {
    const handle = mountedHandle();

    handle.current!.zoomIn();
    handle.current!.zoomOut();
    handle.current!.fit();

    expect(maplibre.map.zoomIn).toHaveBeenCalledOnce();
    expect(maplibre.map.zoomOut).toHaveBeenCalledOnce();
    expect(maplibre.map.fitBounds).toHaveBeenCalledWith(FIRST_VIEW);
  });

  describe('centreOn', () => {
    const centred = (reduced: boolean) => {
      stubReduced(reduced);

      const handle = mountedHandle();
      const onEnd = vi.fn();

      handle.current!.centreOn([18.4, -33.9], onEnd);

      return onEnd;
    };

    // EXP-04
    it('eases to the point at the closest zoom', () => {
      centred(false);

      expect(maplibre.map.easeTo).toHaveBeenCalledWith({
        center: [18.4, -33.9],
        zoom: 10,
      });
    });

    // PIN-10
    it('eases to the zoom that it gets', () => {
      const handle = mountedHandle();

      handle.current!.centreOn([16.5, -34.5], undefined, 6);

      expect(maplibre.map.easeTo).toHaveBeenCalledWith(
        expect.objectContaining({ center: [16.5, -34.5], zoom: 6 })
      );
    });

    // EXP-04
    it('moves with no animation under reduced motion', () => {
      centred(true);

      expect(maplibre.map.easeTo).toHaveBeenCalledWith({
        center: [18.4, -33.9],
        duration: 0,
        zoom: 10,
      });
    });

    // EXP-04
    it('calls back once when the move ends', () => {
      const onEnd = centred(false);
      const [, end] = maplibre.map.once.mock.calls.find(
        ([event]) => event === 'moveend'
      )!;

      expect(onEnd).not.toHaveBeenCalled();
      end();
      expect(onEnd).toHaveBeenCalledOnce();
    });

    // EXP-04
    it('listens for no end when it has no callback', () => {
      const handle = mountedHandle();

      handle.current!.centreOn([18.4, -33.9]);

      expect(maplibre.map.once).not.toHaveBeenCalledWith(
        'moveend',
        expect.anything()
      );
    });

    // EXP-04
    it('adds no listener for the end of the move when it has no callback', () => {
      const handle = mountedHandle();

      handle.current!.centreOn([18.4, -33.9]);

      expect(
        maplibre.map.once.mock.calls.filter(([event]) => event === 'moveend')
      ).toEqual([]);
    });

    // EXP-04
    it('reads the reduced-motion preference of the browser', () => {
      stubReduced(true);

      const handle = mountedHandle();

      handle.current!.centreOn([18.4, -33.9]);

      expect(maplibre.map.easeTo).toHaveBeenCalledWith({
        center: [18.4, -33.9],
        duration: 0,
        zoom: 10,
      });
    });
  });

  // MAP-01
  it('does nothing when the handle is used before the map exists', () => {
    const handle = createRef<MapHandle>();
    const Early = () => {
      // The handle is set in the layout phase, and the map is created after it.
      useLayoutEffect(() => {
        handle.current!.zoomIn();
        handle.current!.zoomOut();
        handle.current!.fit();
        handle.current!.centreOn([18.4, -33.9]);
      }, []);

      return null;
    };

    render(
      <>
        {mapView({ handle })}
        <Early />
      </>
    );

    for (const move of ['zoomIn', 'zoomOut', 'fitBounds', 'easeTo'] as const) {
      expect(maplibre.map[move]).not.toHaveBeenCalled();
    }
  });

  // MAP-01
  it('counts a zoom within the tolerance of a limit as at the limit', () => {
    const onZoomLimits = vi.fn();

    render(mapView({ onZoomLimits }));

    const [, report] = maplibre.map.on.mock.calls[0];

    maplibre.map.getZoom.mockReturnValueOnce(10 - 0.001);
    report();
    expect(onZoomLimits).toHaveBeenLastCalledWith({
      atMax: true,
      atMin: false,
    });
    maplibre.map.getZoom.mockReturnValueOnce(3 + 0.001);
    report();
    expect(onZoomLimits).toHaveBeenLastCalledWith({
      atMax: false,
      atMin: true,
    });
  });

  // MAP-01
  it('reports the zoom limits once the map has loaded', () => {
    const onZoomLimits = vi.fn();

    render(mapView({ onZoomLimits }));

    expect(onZoomLimits).not.toHaveBeenCalled();

    fireLoad();

    expect(onZoomLimits).toHaveBeenCalledExactlyOnceWith({
      atMax: false,
      atMin: false,
    });
  });

  // MAP-01
  it('reports whether the zoom is at a limit after each zoom and resize', () => {
    const onZoomLimits = vi.fn();

    render(mapView({ onZoomLimits }));

    const events = maplibre.map.on.mock.calls.map(([event]) => event);

    expect(events).toEqual(['zoomend', 'resize', 'click']);

    const [, report] = maplibre.map.on.mock.calls[0];

    report();
    expect(onZoomLimits).toHaveBeenLastCalledWith({
      atMax: false,
      atMin: false,
    });
    maplibre.map.getZoom.mockReturnValue(3);
    report();
    expect(onZoomLimits).toHaveBeenLastCalledWith({
      atMax: false,
      atMin: true,
    });
    maplibre.map.getZoom.mockReturnValue(10);
    report();
    expect(onZoomLimits).toHaveBeenLastCalledWith({
      atMax: true,
      atMin: false,
    });
    maplibre.map.getZoom.mockReturnValue(5);
  });

  // MAP-01
  it('keeps MIN_ZOOM as the minimum when the window is too small to need more', () => {
    reportAfterRender();
    expect(maplibre.map.setMinZoom).toHaveBeenLastCalledWith(3);
  });

  // MAP-01
  it('raises the minimum zoom to the cover zoom of a large window', () => {
    const size = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(1440);
    const height = vi
      .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
      .mockReturnValue(900);

    reportAfterRender();
    expect(maplibre.map.setMinZoom).toHaveBeenLastCalledWith(
      coverZoom(MAX_BOUNDS, 1440, 900)
    );
    expect(coverZoom(MAX_BOUNDS, 1440, 900)).toBeGreaterThan(3);
    size.mockRestore();
    height.mockRestore();
  });

  it('shows all the polity layers together', () => {
    render(viewAt());

    expect(maplibre.map.setLayoutProperty.mock.calls).toEqual(
      visibilityCalls('visible')
    );
  });

  it('hides all the polity layers together, then restores them', () => {
    const { rerender } = render(viewAt(FIVE, off));

    expect(maplibre.map.setLayoutProperty.mock.calls).toEqual(
      visibilityCalls('none')
    );

    maplibre.map.setLayoutProperty.mockClear();
    rerender(viewAt());

    expect(maplibre.map.setLayoutProperty.mock.calls).toEqual(
      visibilityCalls('visible')
    );
  });

  it('refilters every polity layer when the Map date changes', () => {
    const { rerender } = render(viewAt());

    expect(callsAfterMoveToNine(rerender)).toEqual(filterCallsOnNine());
  });

  // AR.12: a layer's filters apply without MapView naming it.
  it('applies the filters of any layer it is given when the Map date changes', () => {
    const filter = (day: number) => ['==', ['literal', day], 9];
    const test: Layer = {
      description: 'd',
      filters: day => ({ 'test-fills': filter(day) as never }),
      group: 'boundaries',
      id: 'test',
      label: 'Test',
      layers: [{ id: 'test-fills', source: 'test', type: 'fill' }],
      sources: { test: { data: '/test.geojson', type: 'geojson' } },
    };
    const { rerender } = render(mapView({ layers: [test] }));

    maplibre.map.setFilter.mockClear();
    rerender(mapView({ layers: [test], mapDay: NINE }));

    expect(maplibre.map.setFilter.mock.calls).toEqual([
      ['test-fills', filter(9)],
    ]);
  });

  it('shows and hides a drawing layer that has no filter, and clears any earlier one', () => {
    const bare: Layer = {
      description: 'd',
      filters: () => ({}),
      group: 'boundaries',
      id: 'bare',
      label: 'Bare',
      layers: [{ id: 'bare-fills', source: 'bare', type: 'fill' }],
      sources: { bare: { data: '/bare.geojson', type: 'geojson' } },
    };

    render(mapView({ layers: [bare], visible: { bare: false } }));

    expect(maplibre.map.setFilter.mock.calls).toEqual([['bare-fills', null]]);
    expect(maplibre.map.setLayoutProperty).toHaveBeenCalledWith(
      'bare-fills',
      'visibility',
      'none'
    );
  });

  describe('Pins', () => {
    const picking: Layer = {
      description: 'd',
      filters: (day, open) => ({
        'pick-ring': ['==', ['literal', `${day}:${open}`], 'x'] as never,
      }),
      group: 'boundaries',
      id: 'pick',
      label: 'Pick',
      layers: [
        { id: 'pick-ring', source: 'pick', type: 'circle' },
        { id: 'pick-symbols', source: 'pick', type: 'symbol' },
      ],
      select: ['pick-symbols'],
      sources: { pick: { data: '/pick.geojson', type: 'geojson' } },
    };
    const handler = (event: string) =>
      maplibre.map.on.mock.calls.find(([name]) => name === event)![1];
    const CAPE_TOWN = { lngLat: { lat: -33.9, lng: 18.4 } };
    const clickMap = (at: Partial<typeof CAPE_TOWN> = {}) =>
      handler('click')({
        originalEvent: { target: document.body },
        point: { x: 3, y: 4 },
        ...at,
      });
    const view = (props: Partial<Parameters<typeof MapView>[0]> = {}) =>
      render(mapView({ layers: [picking], ...props }));

    describe('markers', () => {
      // A marker for each day up to 9, at a point that moves with the day; day 9 has none.
      const marking: Layer = {
        ...picking,
        markers: (day, open, onOpen) =>
          day >= NINE
            ? []
            : [
                {
                  key: 'farm',
                  node: (
                    <button onClick={() => onOpen('p2')} type='button'>
                      {`Farm on ${day}, open ${open}`}
                    </button>
                  ),
                  position: [26.1, -29.1],
                },
              ],
      };

      beforeEach(() => {
        maplibre.markers.length = 0;
        maplibre.Marker.mockClear();
      });

      // The map fires `load` and the zoom is then known (EXP-08): markers wait for it.
      const load = () => act(fireLoad);
      const shown = (props: Partial<Parameters<typeof MapView>[0]> = {}) => {
        const utils = view(props);

        load();

        return utils;
      };

      // PIN-06
      it('places each marker of a layer at its point and draws its node there', () => {
        shown({ layers: [marking], open: { id: 'p1', position: [0, 0] } });

        expect(maplibre.markers).toHaveLength(1);
        expect(maplibre.markers[0].lngLat).toEqual([26.1, -29.1]);
        expect(maplibre.markers[0].element.textContent).toBe(
          `Farm on ${FIVE}, open p1`
        );
      });

      it('keeps a marker from day to day, and removes it when the day has none', () => {
        const { rerender } = shown({ layers: [marking] });
        const at = (mapDay: typeof FIVE) =>
          mapView({ layers: [marking], mapDay });

        expect(maplibre.Marker).toHaveBeenCalledOnce();
        rerender(at(asDay(6)));
        expect(maplibre.Marker).toHaveBeenCalledOnce();
        expect(maplibre.markers[0].element.textContent).toBe(
          'Farm on 6, open undefined'
        );

        rerender(at(NINE));
        expect(maplibre.markers[0].remove).toHaveBeenCalledOnce();
      });

      // PIN-06
      it('makes a new marker when a key comes back after its marker was removed', () => {
        const { rerender } = shown({ layers: [marking] });

        rerender(mapView({ layers: [marking], mapDay: NINE }));
        rerender(mapView({ layers: [marking] }));

        expect(maplibre.Marker).toHaveBeenCalledTimes(2);
        expect(maplibre.markers).toHaveLength(2);
      });

      // PIN-06
      it('places no marker for a layer that has no markers', () => {
        view({ layers: [picking] });

        expect(maplibre.markers).toHaveLength(0);
      });

      // PIN-02
      it('lets a marker ask to open a Pin when the page gives no handler', () => {
        let open: (id: string) => void = () => {};
        const asking: Layer = {
          ...picking,
          markers: (_day, _open, onOpen) => {
            open = onOpen;

            return [];
          },
        };

        view({ layers: [asking] });

        expect(() => open('p2')).not.toThrow();
      });

      // EXP-08
      describe('the zoom', () => {
        const query = window.matchMedia;
        let zoomed: number[] = [];
        let zoomTo: ZoomTo;
        const watching: Layer = {
          ...picking,
          markers: (_day, _open, _onOpen, zoom, onZoom) => {
            zoomed.push(zoom);
            zoomTo = onZoom;

            return [];
          },
        };
        const reduced = (matches: boolean) => {
          window.matchMedia = (() => ({
            matches,
          })) as unknown as typeof window.matchMedia;
        };

        /** Loads the map, then a marker asks for the zoom of its group. */
        const askForZoom = (still: boolean, byKeyboard: boolean) => {
          reduced(still);
          shown({ layers: [watching] });
          zoomTo([18.4, -33.9], 8, byKeyboard);
        };

        beforeEach(() => {
          zoomed = [];
        });

        afterEach(() => {
          window.matchMedia = query;
          maplibre.map.getZoom.mockReturnValue(5);
        });

        it('places no marker until the map has a zoom', () => {
          view({ layers: [watching] });

          expect(zoomed).toEqual([]);
        });

        it('gives the markers the zoom of the map once it has loaded', () => {
          shown({ layers: [watching] });

          expect(zoomed).toEqual([5]);
        });

        it('changes the groups once, when the zoom stops, and not on a pan', () => {
          shown({ layers: [watching] });
          zoomed = [];
          maplibre.map.getZoom.mockReturnValue(7);
          act(() => handler('zoomend')());

          expect(zoomed).toEqual([7]);

          // A pan fires `moveend` and `move`, which the view does not follow.
          expect(
            maplibre.map.on.mock.calls
              .map(([event]) => event)
              .filter(event => event === 'moveend')
          ).toEqual([]);
        });

        it('eases to the group at its zoom when a marker asks', () => {
          askForZoom(false, false);

          expect(maplibre.map.easeTo).toHaveBeenCalledWith({
            center: [18.4, -33.9],
            zoom: 8,
          });
          expect(maplibre.canvasFocus).not.toHaveBeenCalled();
        });

        it('moves with no animation under reduced motion', () => {
          askForZoom(true, false);

          expect(maplibre.map.easeTo).toHaveBeenCalledWith({
            center: [18.4, -33.9],
            duration: 0,
            zoom: 8,
          });
        });

        it('puts the focus on the map after a press by keyboard', () => {
          askForZoom(false, true);

          expect(maplibre.canvasFocus).toHaveBeenCalledOnce();
          expect(maplibre.map.easeTo).toHaveBeenCalledOnce();
        });

        it('moves a marker that keeps its key', () => {
          const moving: Layer = {
            ...picking,
            markers: (day: number) => [
              {
                key: 'farm',
                node: <span />,
                position: [26 + day, -29.1],
              },
            ],
          };
          const { rerender } = shown({ layers: [moving] });

          rerender(mapView({ layers: [moving], mapDay: asDay(6) }));

          expect(maplibre.Marker).toHaveBeenCalledOnce();
          expect(maplibre.markers[0].lngLat).toEqual([32, -29.1]);
        });
      });

      it('places no marker of a layer that is switched off', () => {
        view({ layers: [marking], visible: { [picking.id]: false } });

        expect(maplibre.markers).toHaveLength(0);
      });

      // PIN-02
      it('opens the Pin a marker asks for', () => {
        const onOpenPin = vi.fn();

        shown({ layers: [marking], onOpenPin });
        fireEvent.click(
          within(maplibre.markers[0].element).getByRole('button')
        );

        expect(onOpenPin).toHaveBeenCalledExactlyOnceWith('p2');
      });

      // PIN-06: a fold removes the clicked Pin, so the map must not read the click as one on empty map.
      it('keeps the clicks of a marker from the map, and lets its presses and touches bubble', () => {
        shown({ layers: [marking] });

        const { element } = maplibre.markers[0];
        const parent = document.createElement('div');
        const heard: string[] = [];

        parent.append(element);

        for (const type of [
          'click',
          'dblclick',
          'mousedown',
          'touchstart',
          'touchend',
          'pointerdown',
        ]) {
          parent.addEventListener(type, () => heard.push(type));
          element.dispatchEvent(new Event(type, { bubbles: true }));
        }

        expect(heard).toEqual([
          'mousedown',
          'touchstart',
          'touchend',
          'pointerdown',
        ]);
      });
    });

    // PIN-02
    it('reports the id of the Pin under a click', () => {
      const onOpenPin = vi.fn();
      const onEmptyClick = vi.fn();

      view({ onEmptyClick, onOpenPin });
      maplibre.map.queryRenderedFeatures.mockReturnValueOnce([
        { properties: { id: 'p1' } },
      ]);
      clickMap();

      expect(maplibre.map.queryRenderedFeatures).toHaveBeenCalledWith(
        { x: 3, y: 4 },
        { layers: ['pick-symbols'] }
      );
      expect(onOpenPin).toHaveBeenCalledWith('p1');
      expect(onEmptyClick).not.toHaveBeenCalled();
    });

    describe('a stale feature index', () => {
      const stale = () => {
        throw new Error('feature index out of bounds');
      };
      const click = () => clickMap(CAPE_TOWN);

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['requestAnimationFrame'] });
      });

      afterEach(() => {
        vi.useRealTimers();
        maplibre.map.queryRenderedFeatures.mockReset();
      });

      // PIN-02
      it('asks again on the next frame, then opens the Pin', () => {
        const onOpenPin = vi.fn();

        view({ onOpenPin });
        maplibre.map.project.mockReturnValue({ x: 7, y: 8 });
        maplibre.map.queryRenderedFeatures
          .mockImplementationOnce(stale)
          .mockReturnValueOnce([{ properties: { id: 'p1' } }]);
        click();

        expect(onOpenPin).not.toHaveBeenCalled();

        vi.advanceTimersToNextFrame();

        expect(onOpenPin).toHaveBeenCalledExactlyOnceWith('p1');
        expect(maplibre.map.queryRenderedFeatures).toHaveBeenLastCalledWith(
          { x: 7, y: 8 },
          { layers: ['pick-symbols'] }
        );
      });

      // PIN-01
      it('reports empty map when the next ask finds no feature', () => {
        const onEmptyClick = vi.fn();

        view({ onEmptyClick });
        maplibre.map.queryRenderedFeatures
          .mockImplementationOnce(stale)
          .mockReturnValueOnce([]);
        click();
        vi.advanceTimersToNextFrame();

        expect(onEmptyClick).toHaveBeenCalledExactlyOnceWith({
          latitude: -33.9,
          longitude: 18.4,
        });
      });

      // PIN-01
      it('drops the click after 10 stale asks', () => {
        const onEmptyClick = vi.fn();
        const onOpenPin = vi.fn();

        view({ onEmptyClick, onOpenPin });
        maplibre.map.queryRenderedFeatures.mockImplementation(stale);
        click();

        for (let ask = 1; ask < 10; ask += 1) vi.advanceTimersToNextFrame();

        expect(vi.getTimerCount()).toBe(0);
        expect(onOpenPin).not.toHaveBeenCalled();
        expect(onEmptyClick).not.toHaveBeenCalled();
        expect(maplibre.map.queryRenderedFeatures).toHaveBeenCalledTimes(10);
      });

      // PIN-02
      it('drops a click that still waits when a newer click comes', () => {
        const onOpenPin = vi.fn();

        view({ onOpenPin });
        maplibre.map.queryRenderedFeatures
          .mockImplementationOnce(stale)
          .mockReturnValueOnce([{ properties: { id: 'newer' } }])
          .mockReturnValue([{ properties: { id: 'older' } }]);
        click();
        click();
        vi.advanceTimersToNextFrame();

        expect(onOpenPin).toHaveBeenCalledExactlyOnceWith('newer');
      });

      // PIN-01
      it('throws another error again', () => {
        view({});
        maplibre.map.queryRenderedFeatures.mockImplementationOnce(() => {
          throw new Error('layer missing');
        });

        expect(click).toThrow('layer missing');
      });
    });

    it('reports a click on empty map, and ignores a click when nothing listens', () => {
      const onEmptyClick = vi.fn();
      const { rerender } = view({ onEmptyClick });

      clickMap(CAPE_TOWN);
      // PIN-01: the point of the click, latitude and longitude
      expect(onEmptyClick).toHaveBeenCalledExactlyOnceWith({
        latitude: -33.9,
        longitude: 18.4,
      });

      maplibre.map.queryRenderedFeatures.mockReturnValueOnce([
        { properties: { id: 'p1' } },
      ]);
      expect(clickMap).not.toThrow();
      rerender(mapView({ layers: [picking] }));
      expect(clickMap).not.toThrow();
    });

    it('asks no layer when no layer can be picked', () => {
      view({ layers });
      clickMap();

      expect(maplibre.map.queryRenderedFeatures).not.toHaveBeenCalled();
    });

    // PIN-02: the popup stays at its Pin
    it('reports the pixel point of the open Pin now and after each move, then none', () => {
      const onOpenPoint = vi.fn();
      const open = { id: 'p1', position: [18.4, -33.9] as [number, number] };

      maplibre.map.project.mockReturnValue({ x: 10, y: 20 });

      const { rerender } = view({ onOpenPoint, open });

      expect(maplibre.map.project).toHaveBeenCalledWith([18.4, -33.9]);
      expect(onOpenPoint).toHaveBeenLastCalledWith({ x: 10, y: 20 });

      maplibre.map.project.mockReturnValue({ x: 30, y: 40 });
      handler('move')();
      expect(onOpenPoint).toHaveBeenLastCalledWith({ x: 30, y: 40 });

      rerender(mapView({ layers: [picking], onOpenPoint }));
      expect(maplibre.map.off).toHaveBeenCalledWith(
        'move',
        expect.any(Function)
      );
      expect(onOpenPoint).toHaveBeenLastCalledWith(null);
      maplibre.map.project.mockReturnValue({ x: 0, y: 0 });
    });

    // PIN-01: the click popup stays at its point
    it('reports the pixel point of the clicked position after each move, then none', () => {
      const onOpenPoint = vi.fn();

      maplibre.map.project.mockReturnValue({ x: 5, y: 6 });

      const { rerender } = view({ clicked: [18.4, -33.9], onOpenPoint });

      expect(maplibre.map.project).toHaveBeenCalledWith([18.4, -33.9]);
      expect(onOpenPoint).toHaveBeenLastCalledWith({ x: 5, y: 6 });

      maplibre.map.project.mockReturnValue({ x: 7, y: 8 });
      handler('move')();
      expect(onOpenPoint).toHaveBeenLastCalledWith({ x: 7, y: 8 });

      // An open Pin wins over a clicked position.
      maplibre.map.project.mockClear();
      rerender(
        mapView({
          clicked: [18.4, -33.9],
          layers: [picking],
          onOpenPoint,
          open: { id: 'p1', position: [1, 2] },
        })
      );
      expect(maplibre.map.project).toHaveBeenCalledWith([1, 2]);

      rerender(mapView({ layers: [picking], onOpenPoint }));
      expect(onOpenPoint).toHaveBeenLastCalledWith(null);
      maplibre.map.project.mockReturnValue({ x: 0, y: 0 });
    });

    // PIN-02
    it('gives the open Pin to the filters, so the ring follows it', () => {
      const { rerender } = view({
        open: { id: 'p1', position: [18.4, -33.9] },
      });

      expect(maplibre.map.setFilter).toHaveBeenCalledWith('pick-ring', [
        '==',
        ['literal', `${FIVE}:p1`],
        'x',
      ]);

      maplibre.map.setFilter.mockClear();
      rerender(mapView({ layers: [picking] }));
      expect(maplibre.map.setFilter).toHaveBeenCalledWith('pick-ring', [
        '==',
        ['literal', `${FIVE}:undefined`],
        'x',
      ]);
    });
  });

  it.each([
    // MAP-05
    [
      'hides only the layer that is switched off',
      { ids: POLITY_IDS, layer: polityLayer },
      testLayer,
      'visible',
    ],
    // EXP-02
    [
      'hides a child layer with its parent, and a parent with no child stays',
      { ids: TEST_IDS, layer: testLayer },
      { ...testLayer, id: 'child', parent: testLayer.id },
      'none',
    ],
  ] as const)('%s', (_name, first, second, secondWhenFirstIsOff) => {
    const both = [first.layer, second];
    const { rerender } = render(
      mapView({ layers: both, visible: { [first.layer.id]: false } })
    );

    expect(maplibre.map.setLayoutProperty.mock.calls).toEqual([
      ...visibilityCalls('none', first.ids),
      ...visibilityCalls(secondWhenFirstIsOff, TEST_IDS),
    ]);

    maplibre.map.setLayoutProperty.mockClear();
    rerender(mapView({ layers: both, visible: { [second.id]: false } }));

    expect(maplibre.map.setLayoutProperty.mock.calls).toEqual([
      ...visibilityCalls('visible', first.ids),
      ...visibilityCalls('none', TEST_IDS),
    ]);
  });

  // MAP-05
  it('shows the shared district lines only while the "Polities" row is off', () => {
    const districts = districtLayer([]);
    const layers = [polityLayer, districts];
    const shared = ['district-lines-shared', 'district-lines-shared-low'];
    const sharedCalls = () =>
      maplibre.map.setLayoutProperty.mock.calls.filter(([id]) =>
        shared.includes(id as string)
      );
    const { rerender } = render(mapView({ layers }));

    expect(sharedCalls()).toEqual(visibilityCalls('none', shared));

    maplibre.map.setLayoutProperty.mockClear();
    rerender(mapView({ layers, visible: { [polityLayer.id]: false } }));
    expect(sharedCalls()).toEqual(visibilityCalls('visible', shared));

    maplibre.map.setLayoutProperty.mockClear();
    rerender(
      mapView({
        layers,
        visible: { [districts.id]: false, [polityLayer.id]: false },
      })
    );
    expect(sharedCalls()).toEqual(visibilityCalls('none', shared));
  });

  it('waits for the style to load before changing layers', () => {
    maplibre.map.isStyleLoaded.mockReturnValue(false);

    const { unmount } = render(viewAt());

    expect(maplibre.map.setFilter).not.toHaveBeenCalled();
    expect(maplibre.map.once).toHaveBeenCalledWith(
      'load',
      expect.any(Function)
    );

    // The first `load` listener marks the map loaded; the last applies the Map date.
    const [, apply] = maplibre.map.once.mock.calls.findLast(
      ([event]) => event === 'load'
    )!;

    apply();
    expect(maplibre.map.setFilter).toHaveBeenCalledTimes(POLITY_IDS.length);

    unmount();
    expect(maplibre.map.off).toHaveBeenCalledWith('load', apply);
  });

  // MAP-04: setFilter makes isStyleLoaded() false until the tiles reload, and `load` never fires again.
  it('applies a Map date change while tiles reload after the first load', () => {
    maplibre.map.isStyleLoaded.mockReturnValue(false);

    const { rerender } = render(viewAt());

    fireLoad();

    expect(callsAfterMoveToNine(rerender)).toEqual(filterCallsOnNine());
  });

  // NFR-01
  it('times each Map date change until the map is idle', () => {
    const measure = vi.spyOn(performance, 'measure');

    render(viewAt());

    expect(maplibre.map.once).toHaveBeenCalledWith(
      'idle',
      expect.any(Function)
    );
    expect(measure).not.toHaveBeenCalled();

    const [, onIdle] = maplibre.map.once.mock.calls.find(
      ([event]) => event === 'idle'
    )!;

    onIdle();
    expect(measure).toHaveBeenCalledWith('map-date-redraw', 'map-date-change');
    measure.mockRestore();
  });

  // NFR-01
  it.each([
    [
      'Event window',
      { eventWindow: 5 },
      { eventWindow: 10 },
      ['event-window-redraw', 'event-window-change'],
    ],
    [
      'filters',
      { filterValue: { branch: '' } },
      { filterValue: { branch: 'ancestors' } },
      ['filter-redraw', 'filter-change'],
    ],
  ])(
    'times a change of the %s until idle, and not the first value',
    (_prop, first, next, [redraw, change]) => {
      const measure = vi.spyOn(performance, 'measure');
      const idles = () =>
        maplibre.map.once.mock.calls.filter(([event]) => event === 'idle');
      const { rerender } = render(mapView(first));
      const before = idles().length;

      rerender(mapView(first));
      expect(idles()).toHaveLength(before);
      // `MapShell` sets the mark at the change.
      performance.mark(change);
      rerender(mapView(next));
      expect(idles()).toHaveLength(before + 1);
      idles().at(-1)![1]();
      expect(measure).toHaveBeenCalledWith(redraw, change);
      measure.mockRestore();
    }
  );

  // NFR-01, PIN-02
  it('marks a Map date change, and not an open Pin or a layer toggle', () => {
    const mark = vi.spyOn(performance, 'mark');
    const open = { id: 'p1', position: [18.4, -33.9] as [number, number] };
    const view = (day: number, extra = {}, visible = on) =>
      mapView({ mapDay: day as typeof FIVE, visible, ...extra });
    const { rerender } = render(view(FIVE));
    const first = mark.mock.calls.length;

    expect(first).toBeGreaterThan(0);
    rerender(view(FIVE, { open }));
    rerender(view(FIVE, { open }, { ...on, [polityLayer.id]: false }));
    rerender(view(FIVE));
    expect(mark).toHaveBeenCalledTimes(first);
    rerender(view(NINE));
    expect(mark).toHaveBeenCalledTimes(first + 1);
    mark.mockRestore();
  });

  // PIN-03
  describe('icons', () => {
    const iconLayer: Layer = {
      ...testLayer,
      icons: { 'pin-birth': 'M0 0H24V24Z' },
    };
    const missing = () =>
      maplibre.map.setMissingStyleImageResolver.mock.calls.findLast(
        ([resolver]) => resolver !== null
      )![0] as (id: string) => Promise<void>;

    it('draws a missing image of a layer as an SDF image at the device pixel ratio', async () => {
      render(mapView({ layers: [iconLayer] }));
      await missing()('pin-birth');

      expect(iconImage).toHaveBeenCalledWith(
        'M0 0H24V24Z',
        window.devicePixelRatio
      );
      expect(maplibre.map.addImage).toHaveBeenCalledExactlyOnceWith(
        'pin-birth',
        expect.objectContaining({ width: 'M0 0H24V24Z'.length }),
        { pixelRatio: window.devicePixelRatio, sdf: true }
      );
    });

    // BND-04
    it('draws a missing fill pattern as a plain image at the device pixel ratio, with no sdf', async () => {
      render(mapView({ layers: [polityLayer] }));
      await missing()('hatch-contested');

      expect(iconImage).not.toHaveBeenCalled();
      expect(maplibre.map.addImage).toHaveBeenCalledExactlyOnceWith(
        'hatch-contested',
        hatchImage(map.hatch, window.devicePixelRatio),
        { pixelRatio: window.devicePixelRatio }
      );
    });

    it('ignores an image that no layer names', async () => {
      render(mapView({ layers: [iconLayer, polityLayer] }));
      await missing()('basemap-sprite');

      expect(maplibre.map.addImage).not.toHaveBeenCalled();
    });

    it('resolves the images of the layers of the latest render', async () => {
      const { rerender } = render(mapView({ layers: [testLayer] }));

      rerender(mapView({ layers: [iconLayer] }));
      await missing()('pin-birth');

      expect(maplibre.map.addImage).toHaveBeenCalledOnce();
    });

    // MAP-02
    describe('the basemap image', () => {
      const picture = { height: 512, width: 512 };
      const view = () => render(mapView({ layers: [testLayer] }));

      it('loads the tile once and adds it at one pixel per CSS pixel', async () => {
        maplibre.map.loadImage.mockResolvedValue({ data: picture });
        // The map has the image after the first add.
        maplibre.map.hasImage
          .mockReturnValueOnce(false)
          .mockReturnValueOnce(true);
        view();
        // Two tiles can ask before the file arrives.
        await Promise.all([
          missing()('land-texture'),
          missing()('land-texture'),
        ]);

        expect(maplibre.map.loadImage).toHaveBeenCalledExactlyOnceWith(
          '/map/land-texture.png'
        );
        expect(maplibre.map.addImage).toHaveBeenCalledExactlyOnceWith(
          'land-texture',
          picture,
          { pixelRatio: 1 }
        );
      });

      it('keeps the one load after a rerender', async () => {
        maplibre.map.loadImage.mockResolvedValue({ data: picture });

        const { rerender } = view();

        await missing()('land-texture');
        rerender(mapView({ layers: [polityLayer], mapDay: NINE }));
        await missing()('land-texture');

        expect(maplibre.map.loadImage).toHaveBeenCalledOnce();
      });

      it('adds nothing and sends no second request after a failed load', async () => {
        maplibre.map.loadImage.mockRejectedValue(new Error('404'));
        view();
        await missing()('land-texture');
        await missing()('land-texture');

        expect(maplibre.map.loadImage).toHaveBeenCalledOnce();
        expect(maplibre.map.addImage).not.toHaveBeenCalled();
      });

      it('does not treat the name of an Object method as an image', async () => {
        view();
        await missing()('constructor');

        expect(maplibre.map.loadImage).not.toHaveBeenCalled();
      });
    });

    it('stops resolving images on unmount', () => {
      const { unmount } = render(mapView({ layers: [iconLayer] }));

      unmount();
      expect(
        maplibre.map.setMissingStyleImageResolver
      ).toHaveBeenLastCalledWith(null);
    });
  });

  // NFR-02
  describe('a file that the page fetches', () => {
    const FILE = 'http://localhost/map/polities.geojson';
    const LOCAL = 'blob:http://localhost/1';
    const body = new Blob(['{}']);
    let fetched: ReturnType<typeof vi.fn<typeof fetch>>;
    let revoke: ReturnType<typeof vi.fn<(url: string) => void>>;

    beforeEach(() => {
      fetched = vi.fn<typeof fetch>(async () => new Response(body));
      revoke = vi.fn<(url: string) => void>();
      vi.stubGlobal('fetch', fetched);
      vi.spyOn(URL, 'createObjectURL').mockReturnValue(LOCAL);
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revoke);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    // The `transformRequest` that the view gives MapLibre.
    const transform = (pageFetched?: string[]) => {
      render(mapView({ pageFetched }));

      const [[options]] = maplibre.Map.mock.calls as unknown as [
        [{ transformRequest: RequestTransformFunction }],
      ];

      return options.transformRequest;
    };
    const handler = (event: string) =>
      maplibre.map.on.mock.calls.findLast(([name]) => name === event)![1];
    const load = () => transform(['polities'])(FILE, 'Source');

    it('fetches the file itself and gives the worker a local URL of it', async () => {
      await expect(load()).resolves.toEqual({ url: LOCAL });
      expect(fetched).toHaveBeenCalledExactlyOnceWith(FILE);
      expect(URL.createObjectURL).toHaveBeenCalledOnce();
    });

    // MAP-07: "Try again" loads the source again.
    it('fetches a new copy on each load', async () => {
      const request = transform(['polities']);

      await request(FILE, 'Source');
      await request(FILE, 'Source');

      expect(fetched).toHaveBeenCalledTimes(2);
    });

    it.each([
      ['another file', 'http://localhost/map/land.geojson', 'Source'],
      ['a glyph file', 'http://localhost/glyphs/a/0-255.pbf', 'Glyphs'],
    ] as const)('leaves the URL of %s to MapLibre', (_name, url, type) => {
      expect(transform(['polities'])(url, type)).toBeUndefined();
      expect(fetched).not.toHaveBeenCalled();
    });

    it('leaves each URL to MapLibre with no file to fetch', () => {
      expect(transform()(FILE, 'Source')).toBeUndefined();
      expect(fetched).not.toHaveBeenCalled();
    });

    it('fails the request if the file is not there', async () => {
      fetched.mockResolvedValue(new Response(null, { status: 404 }));

      await expect(load()).rejects.toThrow('404');
      expect(URL.createObjectURL).not.toHaveBeenCalled();
    });

    it('fails the request if the network fails', async () => {
      fetched.mockRejectedValue(new TypeError('Failed to fetch'));

      await expect(load()).rejects.toThrow('Failed to fetch');
    });

    it('frees the local URL once, when its source has loaded', async () => {
      await load();
      act(() => {
        handler('sourcedata')({ isSourceLoaded: false, sourceId: 'polities' });
        handler('sourcedata')({ isSourceLoaded: true, sourceId: 'land' });
      });

      expect(revoke).not.toHaveBeenCalled();

      act(() => {
        handler('sourcedata')({ isSourceLoaded: true, sourceId: 'polities' });
        handler('sourcedata')({ isSourceLoaded: true, sourceId: 'polities' });
      });

      expect(revoke).toHaveBeenCalledExactlyOnceWith(LOCAL);
    });

    // MapLibre fires `remove` when the view takes the map away.
    const removeMap = () =>
      act(() => {
        maplibre.map.once.mock.calls
          .filter(([event]) => event === 'remove')
          .forEach(([, onRemove]) => onRemove());
      });

    it('frees the local URL when the map goes before the source loads', async () => {
      await load();
      removeMap();

      expect(revoke).toHaveBeenCalledExactlyOnceWith(LOCAL);
    });

    it('frees the local URL of a fetch that ends after the map has gone', async () => {
      const request = transform(['polities']);

      removeMap();
      await request(FILE, 'Source');

      expect(revoke).toHaveBeenCalledExactlyOnceWith(LOCAL);
    });

    it('frees the local URL when its source fails', async () => {
      await load();
      act(() => handler('error')({ sourceId: 'land' }));

      expect(revoke).not.toHaveBeenCalled();

      act(() => handler('error')({ sourceId: 'polities' }));

      expect(revoke).toHaveBeenCalledExactlyOnceWith(LOCAL);
    });
  });

  // NFR-01
  describe('source data', () => {
    const dataLayer = (data: object): Layer => ({
      ...testLayer,
      sources: { 'test-layer': { data, type: 'geojson' } as never },
    });
    const FIRST = { features: [], type: 'FeatureCollection' };
    const SECOND = { features: [], type: 'FeatureCollection' };
    /** Draws a layer with the first data, then with the second. */
    const replaceData = (layerOf: (data: object) => Layer) => {
      const view = render(mapView({ layers: [layerOf(FIRST)] }));

      view.rerender(mapView({ layers: [layerOf(SECOND)] }));

      return view;
    };

    it('does not send the data the style was built with', () => {
      render(mapView({ layers: [dataLayer(FIRST)] }));

      expect(maplibre.source.setData).not.toHaveBeenCalled();
    });

    it('sends new data once, and not again for a Map date change', () => {
      const { rerender } = render(mapView({ layers: [dataLayer(FIRST)] }));
      const next = [dataLayer(SECOND)];

      rerender(mapView({ layers: next }));
      expect(maplibre.map.getSource).toHaveBeenCalledWith('test-layer');
      expect(maplibre.source.setData).toHaveBeenCalledExactlyOnceWith(SECOND);

      rerender(mapView({ layers: next, mapDay: NINE }));
      rerender(mapView({ layers: [dataLayer(SECOND)], mapDay: NINE }));
      expect(maplibre.source.setData).toHaveBeenCalledOnce();
    });

    it('leaves a source that has a URL alone', () => {
      const { rerender } = render(mapView({ layers: [polityLayer] }));

      rerender(mapView({ layers: [{ ...polityLayer }] }));
      expect(maplibre.source.setData).not.toHaveBeenCalled();
    });

    it('sends no data to a source that is not GeoJSON', () => {
      const raster = (data: object): Layer => ({
        ...testLayer,
        sources: { 'test-layer': { data, type: 'raster' } as never },
      });

      replaceData(raster);

      expect(maplibre.source.setData).not.toHaveBeenCalled();
    });

    it('waits for the style to load before it sends data', () => {
      maplibre.map.isStyleLoaded.mockReturnValue(false);

      const { unmount } = replaceData(dataLayer);

      expect(maplibre.source.setData).not.toHaveBeenCalled();

      fireLoad();

      expect(maplibre.source.setData).toHaveBeenCalledExactlyOnceWith(SECOND);
      unmount();
    });
  });

  describe('lookup source', () => {
    const DATA = { features: [], type: 'FeatureCollection' } as const;
    const show = (onData = vi.fn(), onError = vi.fn()) => ({
      onData,
      onError,
      ...render(
        mapView({
          lookupSource: { attempt: 0, id: 'polities', onData, onError },
        })
      ),
    });
    const fireError = (sourceId: string) => {
      const [, handler] = maplibre.map.on.mock.calls.find(
        ([name]) => name === 'error'
      )!;

      handler({ sourceId });
    };

    // MAP-07
    it('gives the data of the source to onData once, with no request of its own', async () => {
      maplibre.source.getData.mockResolvedValue(DATA);

      const { onData, onError } = show();

      await vi.waitFor(() => expect(onData).toHaveBeenCalledWith(DATA));
      expect(onData).toHaveBeenCalledOnce();
      expect(onError).not.toHaveBeenCalled();
      expect(maplibre.map.getSource).toHaveBeenCalledWith('polities');
      expect(maplibre.source.getData).toHaveBeenCalledOnce();
    });

    it('waits for the load while the style is not up', async () => {
      maplibre.map.isStyleLoaded.mockReturnValue(false);
      maplibre.source.getData.mockResolvedValue(DATA);

      const { onData } = show();

      expect(maplibre.source.getData).not.toHaveBeenCalled();

      fireLoad();

      await vi.waitFor(() => expect(onData).toHaveBeenCalledWith(DATA));
    });

    it('calls onError once when the source fails, and ignores another source', () => {
      maplibre.map.isStyleLoaded.mockReturnValue(false);

      const { onError } = show();

      fireError('pins');
      expect(onError).not.toHaveBeenCalled();

      fireError('polities');
      fireError('polities');
      expect(onError).toHaveBeenCalledOnce();
    });

    it('calls onError when the source gives no data', async () => {
      maplibre.source.getData.mockRejectedValue(new Error('no data'));

      const { onData, onError } = show();

      await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
      expect(onData).not.toHaveBeenCalled();
    });

    it('drops the answer of a map that is gone, and removes its listeners', async () => {
      let answer: (data: typeof DATA) => void = () => {};

      maplibre.source.getData.mockReturnValue(
        new Promise<typeof DATA>(resolve => {
          answer = resolve;
        })
      );

      const { onData, unmount } = show();

      unmount();
      answer(DATA);
      await Promise.resolve();

      expect(onData).not.toHaveBeenCalled();
      expect(maplibre.map.off).toHaveBeenCalledWith('error', expect.anything());
    });

    // MAP-07
    it('ignores an error of the source after it gave its data', async () => {
      maplibre.source.getData.mockResolvedValue(DATA);

      const { onData, onError } = show();

      await vi.waitFor(() => expect(onData).toHaveBeenCalledOnce());
      fireError('polities');

      expect(onError).not.toHaveBeenCalled();
    });

    // MAP-07
    it('reads the source again when the lookup source changes', async () => {
      maplibre.source.getData.mockResolvedValue(DATA);

      const onData = vi.fn();
      const { rerender } = show(onData);

      await vi.waitFor(() => expect(onData).toHaveBeenCalledOnce());
      rerender(
        mapView({
          lookupSource: {
            attempt: 0,
            id: 'other',
            onData,
            onError: vi.fn(),
          },
        })
      );

      await vi.waitFor(() => expect(onData).toHaveBeenCalledTimes(2));
      expect(maplibre.map.getSource).toHaveBeenLastCalledWith('other');
    });

    // MAP-07
    describe('after a retry', () => {
      const retried = () => {
        maplibre.source.getData.mockResolvedValue(DATA);

        const onData = vi.fn();
        const onError = vi.fn();
        const view = (attempt: number) =>
          mapView({
            lookupSource: { attempt, id: 'polities', onData, onError },
          });
        const { rerender, unmount } = render(view(0));

        return { onData, onError, rerender: () => rerender(view(1)), unmount };
      };
      const sourceLoaded = (sourceId: string, isSourceLoaded: boolean) => {
        const [, handler] = maplibre.map.on.mock.calls.findLast(
          ([name]) => name === 'sourcedata'
        )!;

        handler({ isSourceLoaded, sourceId });
      };

      it('reads the data only after the source has loaded again', async () => {
        const { onData, rerender } = retried();

        await vi.waitFor(() => expect(onData).toHaveBeenCalledOnce());
        maplibre.source.getData.mockClear();
        rerender();
        sourceLoaded('pins', true);
        sourceLoaded('polities', false);
        expect(maplibre.source.getData).not.toHaveBeenCalled();
        sourceLoaded('polities', true);
        expect(maplibre.source.getData).toHaveBeenCalledOnce();
        await vi.waitFor(() => expect(onData).toHaveBeenCalledTimes(2));
      });

      it('calls onError when the file fails again, and stops listening on unmount', () => {
        const { onError, rerender, unmount } = retried();

        rerender();

        const [, handler] = maplibre.map.on.mock.calls.findLast(
          ([name]) => name === 'error'
        )!;

        handler({ sourceId: 'polities' });
        expect(onError).toHaveBeenCalledOnce();
        unmount();
        expect(maplibre.map.off).toHaveBeenCalledWith(
          'sourcedata',
          expect.anything()
        );
      });
    });

    it('reads nothing and listens for no error without a lookup source', () => {
      render(viewAt());

      expect(maplibre.source.getData).not.toHaveBeenCalled();
      expect(maplibre.map.on.mock.calls.map(([name]) => name)).not.toContain(
        'error'
      );
    });
  });

  describe('reload', () => {
    it('sets the URL of the source as its data again', () => {
      const handle = mountedHandle();

      handle.current!.reload('polities');
      expect(maplibre.map.getSource).toHaveBeenCalledWith('polities');
      expect(maplibre.source.setData).toHaveBeenCalledExactlyOnceWith(
        '/map/polities.geojson'
      );
    });

    it('does nothing for a source that the map lacks', () => {
      const handle = mountedHandle();

      maplibre.map.getSource.mockReturnValueOnce(
        undefined as unknown as typeof maplibre.source
      );
      handle.current!.reload('none');
      expect(maplibre.source.setData).not.toHaveBeenCalled();
    });
  });

  // NFR-02
  describe('the first load', () => {
    const PARTS = ['coastline', 'land', 'rivers', 'polities', 'land-texture'];
    const onLoad = vi.fn();
    const handlers = (name: string) =>
      maplibre.map.on.mock.calls
        .filter(([event]) => event === name)
        .map(([, handler]) => handler);
    const loaded = (sourceId: string, isSourceLoaded = true) =>
      act(() => handlers('sourcedata')[0]({ isSourceLoaded, sourceId }));
    const idle = () => act(() => handlers('idle')[0]());
    const show = () => render(mapView({ onLoad }));
    const settleTexture = async () => {
      const [resolver] = maplibre.map.setMissingStyleImageResolver.mock
        .calls[0] as unknown as [(id: string) => Promise<void>];

      await act(() => resolver('land-texture'));
    };

    beforeEach(() => onLoad.mockClear());

    it('counts each source that loads, once', () => {
      show();
      loaded('land', false);
      expect(onLoad).not.toHaveBeenCalled();
      loaded('land');
      loaded('land');
      loaded('pins');
      expect(onLoad.mock.calls).toEqual([[{ done: 1, total: PARTS.length }]]);
      loaded('polities');
      expect(onLoad).toHaveBeenLastCalledWith({ done: 2, total: 5 });
    });

    it('counts a source that fails as done', () => {
      show();
      act(() => handlers('error')[0]({ sourceId: 'rivers' }));
      act(() => handlers('error')[0]({ error: new Error('no style') }));
      expect(onLoad.mock.calls).toEqual([[{ done: 1, total: 5 }]]);
    });

    it('counts the texture of a land file that fails, and so reaches ready', () => {
      show();
      act(() => handlers('error')[0]({ sourceId: 'land' }));
      expect(onLoad.mock.calls).toEqual([
        [{ done: 1, total: 5 }],
        [{ done: 2, total: 5 }],
      ]);

      for (const part of ['coastline', 'rivers', 'polities']) loaded(part);

      idle();
      expect(onLoad).toHaveBeenLastCalledWith('ready');
    });

    it('counts the texture when its image settles', async () => {
      maplibre.map.loadImage.mockResolvedValue({ data: new Uint8Array(1) });
      show();
      await settleTexture();
      expect(onLoad).toHaveBeenLastCalledWith({ done: 1, total: 5 });
    });

    it('is not ready on an idle frame while a file is missing', () => {
      show();
      idle();
      for (const part of ['coastline', 'land', 'rivers', 'polities']) {
        loaded(part);
      }

      idle();
      expect(onLoad).not.toHaveBeenCalledWith('ready');
      expect(onLoad).toHaveBeenLastCalledWith({ done: 4, total: 5 });
    });

    it('listens for nothing without onLoad', () => {
      render(viewAt());
      expect(handlers('sourcedata')).toEqual([]);
      expect(handlers('idle')).toEqual([]);
    });

    it('reports ready once, and removes its listeners on unmount', async () => {
      maplibre.map.loadImage.mockResolvedValue({ data: new Uint8Array(1) });

      const { unmount } = show();

      for (const part of PARTS.slice(0, 4)) loaded(part);

      await settleTexture();
      idle();
      expect(onLoad).toHaveBeenLastCalledWith('ready');
      expect(maplibre.map.off).toHaveBeenCalledWith('idle', expect.anything());
      unmount();
      expect(maplibre.map.off).toHaveBeenCalledWith(
        'sourcedata',
        expect.anything()
      );
      expect(maplibre.map.off).toHaveBeenCalledWith('error', expect.anything());
    });

    describe('the first-load measure', () => {
      let measure: ReturnType<typeof vi.spyOn>;

      // `url` is the first page of the browser. `image` is false for a basemap image that fails.
      const reachReady = async ({
        existing = false,
        image = true,
        url,
      }: {
        existing?: boolean;
        image?: boolean;
        url?: string;
      }) => {
        vi.spyOn(performance, 'getEntriesByType').mockReturnValue(
          url ? ([{ name: url }] as PerformanceEntry[]) : []
        );
        vi.spyOn(performance, 'getEntriesByName').mockReturnValue(
          existing ? ([{}] as PerformanceEntry[]) : []
        );
        maplibre.map.loadImage.mockImplementation(() =>
          image
            ? Promise.resolve({ data: new Uint8Array(1) })
            : Promise.reject(new Error('no image'))
        );
        show();
        await settleTexture();
        for (const part of PARTS.slice(0, 4)) loaded(part);

        idle();
        expect(onLoad).toHaveBeenLastCalledWith('ready');
      };

      beforeEach(() => {
        measure = vi
          .spyOn(performance, 'measure')
          .mockImplementation(() => ({}) as unknown as PerformanceMeasure);
      });

      afterEach(() => {
        vi.restoreAllMocks();
      });

      // NFR-02
      it.each([
        ['a direct open of /', 'http://localhost/'],
        ['a direct open of / with a query', 'http://localhost/?person=x'],
      ])('records one measure at ready after %s', async (_name, url) => {
        await reachReady({ url });
        expect(measure).toHaveBeenCalledExactlyOnceWith('first-load');
      });

      it.each([
        ['a first page of /people', { url: 'http://localhost/people' }],
        ['no navigation entry', {}],
        [
          'a basemap image that fails',
          { image: false, url: 'http://localhost/' },
        ],
        ['an entry that exists', { existing: true, url: 'http://localhost/' }],
      ])('records nothing after %s', async (_name, options) => {
        await reachReady(options);
        expect(measure).not.toHaveBeenCalled();
      });

      it('records nothing after a source that fails', () => {
        vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
          { name: 'http://localhost/' },
        ] as PerformanceEntry[]);
        show();
        act(() => handlers('error')[0]({ sourceId: 'land' }));
        for (const part of ['coastline', 'rivers', 'polities']) loaded(part);

        idle();
        expect(onLoad).toHaveBeenLastCalledWith('ready');
        expect(measure).not.toHaveBeenCalled();
      });
    });
  });

  it('puts the map on window only in browser-test builds', () => {
    const { unmount } = render(viewAt());

    expect('kinscapeMap' in window).toBe(false);
    unmount();

    vi.stubEnv('NEXT_PUBLIC_E2E', '1');
    render(viewAt());
    expect('kinscapeMap' in window).toBe(true);
    vi.unstubAllEnvs();
    delete (window as unknown as { kinscapeMap?: unknown }).kinscapeMap;
  });

  it('removes the map on unmount', () => {
    const { unmount } = render(viewAt());

    expect(maplibre.map.remove).not.toHaveBeenCalled();
    unmount();
    expect(maplibre.map.remove).toHaveBeenCalledOnce();
  });
});
