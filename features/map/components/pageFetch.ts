import type {
  ErrorEvent,
  Map as MapLibreMap,
  MapSourceDataEvent,
  RequestTransformFunction,
} from 'maplibre-gl';

import type { Layer } from '@ks/features/map/types';

/** The source id of each file of the sources that `ids` names, by the path of the file. */
const filesOf = (layers: Layer[], ids: string[]) =>
  new Map(
    layers
      .flatMap(layer => Object.entries(layer.sources))
      .flatMap(([id, source]) =>
        ids.includes(id) &&
        source.type === 'geojson' &&
        typeof source.data === 'string'
          ? [[source.data, id] as const]
          : []
      )
  );

/**
 * The files that the page fetches for MapLibre, so that the early request of the page serves them
 * (NFR-02). `transformRequest` gives MapLibre a local URL of the file, and `watch` frees each local
 * URL when its source has loaded or failed.
 */
export const pageFetch = (layers: Layer[], ids: string[]) => {
  const files = filesOf(layers, ids);
  /** The local URL that is not yet free, by source id. */
  const localUrls = new Map<string | undefined, string>();
  let removed = false;

  const free = (id: string | undefined) => {
    const local = localUrls.get(id);

    if (local === undefined) return;

    URL.revokeObjectURL(local);
    localUrls.delete(id);
  };

  const fetchLocal = async (url: string, id: string) => {
    const response = await fetch(url);

    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);

    // Chromium fails `blob()` on a preloaded response, so the function reads the body as a buffer.
    const local = URL.createObjectURL(new Blob([await response.arrayBuffer()]));

    // Two loads of a source can overlap. Free the URL of the earlier load.
    free(id);
    localUrls.set(id, local);

    // The map can go while the fetch runs. No source then loads to free the URL.
    if (removed) free(id);

    return { url: local };
  };

  // Not `async`: MapLibre takes each promise as a new request, so another URL must give `undefined`.
  const transformRequest: RequestTransformFunction = (url, type) => {
    if (type !== 'Source') return undefined;

    const id = files.get(new URL(url).pathname);

    return id === undefined ? undefined : fetchLocal(url, id);
  };

  const watch = (map: MapLibreMap) => {
    if (files.size === 0) return;

    // A sign-out can remove the map before the worker reads a local URL.
    map.once('remove', () => {
      removed = true;
      [...localUrls.keys()].forEach(free);
    });
    map.on('sourcedata', (event: MapSourceDataEvent) => {
      if (event.isSourceLoaded) free(event.sourceId);
    });
    // MapLibre adds `sourceId` to the error event of a source; its type does not list it.
    map.on('error', (event: ErrorEvent) => {
      free((event as { sourceId?: string } & ErrorEvent).sourceId);
    });
  };

  return { transformRequest, watch };
};
