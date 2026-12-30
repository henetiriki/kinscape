import type { PolityLookup } from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { ExportReads, PinFeature } from '#ks/lib/domain/export/types.ts';
import type { PersonId, PlaceId } from '#ks/lib/domain/ids/types.ts';
import type { ChainRow, SpannedPin } from '#ks/lib/domain/pins/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';

import { lookupFor } from '#ks/lib/domain/boundaries/polities-at.mts';
import { formatFuzzyDate } from '#ks/lib/domain/dates/fuzzy-date.mts';
import { eachPage } from '#ks/lib/domain/export/pages.mts';
import { nameOf } from '#ks/lib/domain/persons/name.mts';
import {
  AREA_TYPE_TEXT,
  areaName,
  chainOf,
  chainRowsOf,
  CONTESTED_TEXT,
  contestedTypeText,
  DISTRICT_MARK,
  DISTRICT_TYPE_TEXT,
} from '#ks/lib/domain/pins/chain.mts';

type Point = Pick<Place, 'latitude' | 'longitude'>;

/** The type texts of a district row, and of a district that is a contested claim. */
const DISTRICT_TEXTS = [
  DISTRICT_TYPE_TEXT,
  contestedTypeText(DISTRICT_TYPE_TEXT),
];

/** The name of a row with the mark of its type: an area or a district. */
const markedName = (name: string, type: string | undefined): string => {
  if (type === AREA_TYPE_TEXT) {
    return areaName(name);
  }

  return DISTRICT_TEXTS.some(text => text === type)
    ? `${name}, ${DISTRICT_MARK}`
    : name;
};

/**
 * The text of the chain rows (D5): `name`, or `name (days)`, with "; " between rows. An area reads
 * "<name>, approximate area". A district reads "<name>, district". A contested claim reads
 * "<name>, contested claim".
 */
export const polityText = (rows: ChainRow[]): string =>
  rows
    .map(({ contested, days, name, type }) => {
      const named = markedName(name, type);
      const text = contested ? `${named}, ${CONTESTED_TEXT}` : named;

      return days === undefined ? text : `${text} (${days})`;
    })
    .join('; ');

/**
 * One Feature of a Pin (D1, D2). A Pin with no Place has `geometry: null` and an empty polity (PIN-10).
 * The polity is the text of the chain over the span of the Pin, as the popup shows it (PIN-05).
 */
export const pinFeature = (
  pin: SpannedPin,
  name: string,
  point: Point | undefined,
  lookup: PolityLookup
): PinFeature => ({
  geometry: point
    ? { coordinates: [point.longitude, point.latitude], type: 'Point' }
    : null,
  properties: {
    date: formatFuzzyDate(pin.date),
    eventType: pin.eventType,
    person: name,
    personId: pin.personId,
    pinId: pin.id,
    polity: point
      ? polityText(chainRowsOf(chainOf(pin, pin.span, point, lookup)))
      : '',
  },
  type: 'Feature',
});

/**
 * Writes `pins.geojson` as text chunks: the Persons and Places first, to keep their names and points, then
 * one chunk for each page of Pins (RFC 7946).
 */
export const pinsGeojson = async (
  reads: ExportReads,
  lookup: PolityLookup,
  write: (chunk: string) => void
): Promise<void> => {
  const names = new Map<PersonId, string>();
  const points = new Map<PlaceId, Point>();
  const narrowed = new WeakMap<Point, PolityLookup>();
  let first = true;

  // A Place gives the same shapes to each of its Pins, so one scan of the Boundary versions serves them all.
  const lookupAt = (point: Point | undefined): PolityLookup => {
    if (point === undefined) {
      return lookup;
    }

    const known = narrowed.get(point) ?? lookupFor(point, lookup);

    narrowed.set(point, known);

    return known;
  };

  await eachPage(
    reads.persons,
    row => row.id,
    rows => rows.forEach(row => names.set(row.id, nameOf(row)))
  );
  await eachPage(
    reads.places,
    row => row.id,
    rows => rows.forEach(row => points.set(row.id, row))
  );
  write('{"type":"FeatureCollection","features":[');
  await eachPage(
    reads.pins,
    row => row.id,
    rows => {
      write(
        (first ? '' : ',') +
          rows
            .map(pin => {
              const point =
                pin.placeId === undefined ? undefined : points.get(pin.placeId);

              return JSON.stringify(
                pinFeature(
                  pin,
                  names.get(pin.personId) ?? '',
                  point,
                  lookupAt(point)
                )
              );
            })
            .join(',')
      );
      first = false;
    }
  );
  write(']}');
};
