import type { GeoJsonProperties } from 'geojson';

/** A feature in the shape that the MapLibre style spec evaluates: its properties and no geometry. */
export const asEvaluated = (properties: GeoJsonProperties) => ({
  geometry: [],
  id: 1,
  properties: properties ?? {},
  type: 1 as const,
});
