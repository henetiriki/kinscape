import { z } from 'zod';

const coastLine = z.array(z.array(z.number()));

/** The coordinate list of each line of the coastline. */
export const coast = z.array(coastLine);

/** A coastline file. A line and a multi-line are read; each other geometry type is skipped. */
export const coastFile = z.object({
  features: z.array(
    z.object({
      geometry: z
        .union([
          z.object({ coordinates: coastLine, type: z.literal('LineString') }),
          z.object({
            coordinates: coast,
            type: z.literal('MultiLineString'),
          }),
          z.object({
            type: z.enum([
              'GeometryCollection',
              'MultiPoint',
              'MultiPolygon',
              'Point',
              'Polygon',
            ]),
          }),
        ])
        .nullable(),
    })
  ),
});
