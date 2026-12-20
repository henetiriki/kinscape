/** A border line of the `polities` source: one chain of edges that stays the same over its dates. */
export type BorderFeature = {
  geometry: { coordinates: number[][]; type: 'LineString' };
  properties: {
    confidence: 'high' | 'low';
    kind: 'border';
    validFrom: number;
    validTo: null | number;
  };
  type: 'Feature';
};

/** The coordinate list of each line of the coastline. */
export type Coast = number[][][];
