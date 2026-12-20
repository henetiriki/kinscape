import { z } from 'zod';

import { asDay, fromDay, toDay } from '#ks/lib/domain/boundaries/model.mts';

const isIsoDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  return (
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    fromDay(toDay(value)) === value
  );
};

const text = z.string().min(1);

const day = z.number().int().transform(asDay);

const isoDate = text.refine(isIsoDate);

const boundaryProperties = z.object({
  confidence: z.enum(['high', 'low']),
  contested: z.boolean(),
  level: z.enum(['district', 'polity']),
  polity: text,
  source: text,
  validFrom: day,
  validTo: day.nullable(),
});

/** Only the outer array is checked; `validate-boundaries.mts` walks the coordinates. */
const multiPolygon = z.object({
  coordinates: z.custom<number[][][][]>(Array.isArray),
  type: z.literal('MultiPolygon'),
});

export const boundaryFeature = z.object({
  geometry: multiPolygon,
  properties: boundaryProperties,
  type: z.literal('Feature'),
});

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

export const polityRow = z.object({ id: text });

export const nameRow = z.object({
  name: text,
  polity: text,
  validFrom: day,
  validTo: day.nullable(),
});

export const sourceRow = z.object({
  attribution: text,
  author: text,
  dateChecked: isoDate,
  id: text,
  layer: text,
  licence: text,
  licenceLink: text,
  processing: text.optional(),
  title: text,
});
