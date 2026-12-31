// The map is on window only in builds made with NEXT_PUBLIC_E2E=1 (playwright.config.ts). This
// type holds each method that a spec calls on it.
export type TestWindow = {
  kinscapeMap: {
    getCenter: () => { lat: number; lng: number };
    getContainer: () => {
      getBoundingClientRect: () => { left: number; top: number };
    };
    getLayoutProperty: (layer: string, name: string) => unknown;
    getMaxZoom: () => number;
    getMinZoom: () => number;
    getPadding: () => {
      bottom: number;
      left: number;
      right: number;
      top: number;
    };
    getPaintProperty: (layer: string, name: string) => unknown;
    getZoom: () => number;
    hasImage: (id: string) => boolean;
    jumpTo: (options: { center?: [number, number]; zoom?: number }) => void;
    once: (event: string, listener: () => void) => void;
    project: (point: [number, number] | { lat: number; lng: number }) => {
      x: number;
      y: number;
    };
    queryRenderedFeatures: (
      geometry:
        | [[number, number], [number, number]]
        | { x: number; y: number }
        | undefined,
      options: { layers: string[] }
    ) => {
      geometry: { coordinates: [number, number] };
      properties: Record<string, string>;
    }[];
    querySourceFeatures: (source: string) => unknown[];
    triggerRepaint: () => void;
    unproject: (point: [number, number]) => { lat: number; lng: number };
  };
};
