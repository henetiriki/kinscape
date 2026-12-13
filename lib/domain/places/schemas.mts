import { z } from 'zod';

import { fuzzyDateText } from '#ks/lib/domain/dates/schemas.mts';
import { parsePlaceId } from '#ks/lib/domain/ids/ids.mts';
import { idField } from '#ks/lib/domain/ids/schemas.mts';
import { MAX_NAME } from '#ks/lib/domain/persons/schemas.mts';
import { requiredText, textField } from '#ks/lib/domain/text/schemas.mts';

/**
 * The most Places a list returns. Each Pin may have its own Place, and the map checks 10,000 Pins,
 * so this matches `MAX_RELATIONSHIPS`.
 */
export const MAX_PLACES = 10_000;

/** The most names a save gives one Place, so a request has a known size. */
export const MAX_PLACE_NAMES = 20;

/** How exactly a Place is known (PIN-02): `street` is street address and `town` is town or city. */
export const PLACE_PRECISIONS = [
  'street',
  'building',
  'erf',
  'farm',
  'suburb',
  'town',
  'district',
  'province',
  'approximate',
] as const;

/** The largest latitude and longitude in degrees, north or south and east or west of zero. */
export const MAX_LATITUDE = 90;
export const MAX_LONGITUDE = 180;

/** What a client may save for a Place (PIN-02). A map click gives no precision, so it defaults. */
export const placeInputSchema = z.strictObject({
  id: idField(parsePlaceId),
  latitude: z.number().min(-MAX_LATITUDE).max(MAX_LATITUDE),
  longitude: z.number().min(-MAX_LONGITUDE).max(MAX_LONGITUDE),
  precision: z.enum(PLACE_PRECISIONS).default('approximate'),
});

/**
 * One name of a Place with its optional dates, as text. A To before its From adds the issue
 * `to-before-from` on `to`, which a date that does not read cannot add.
 */
export const placeNameSchema = z
  .strictObject({
    from: fuzzyDateText,
    name: requiredText(textField(MAX_NAME)),
    to: fuzzyDateText,
  })
  .superRefine(({ from, to }, context) => {
    if (
      from !== undefined &&
      to !== undefined &&
      to.latestDay < from.earliestDay
    ) {
      context.addIssue({
        code: 'custom',
        message: 'to-before-from',
        path: ['to'],
      });
    }
  });

/**
 * What a client saves for the names of one Place (EXP-04): the whole list, so a save replaces the
 * names. A name may start and end in one year (D9).
 */
export const placeNamesInputSchema = z.strictObject({
  names: z.array(placeNameSchema).max(MAX_PLACE_NAMES),
  placeId: idField(parsePlaceId),
});
