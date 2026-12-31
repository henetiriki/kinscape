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
  // The files of 1910, 1994 and today have no `cites` until `map:prepare` rewrites them from a source that has not drifted.
  cites: z.array(text).default([]),
  confidence: z.enum(['high', 'low']),
  contested: z.boolean(),
  level: z.enum(['area', 'district', 'polity']),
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

export const polityRow = z.object({ id: text });

export const nameRow = z.object({
  name: text,
  polity: text,
  validFrom: day,
  validTo: day.nullable(),
});

export const typeRow = z.object({
  polity: text,
  type: z.enum([
    'colony',
    'republic',
    'province',
    'protectorate',
    'homeland',
    'district',
    'country',
    'area',
  ]),
  validFrom: day,
  validTo: day.nullable(),
});

export const parentRow = z.object({
  child: text,
  parent: text,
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
