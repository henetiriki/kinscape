import type {
  MapPin,
  PlacedPin,
  SpannedPin,
  UnmappedPin,
} from '#ks/lib/domain/pins/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';

/** Whether the Pin has a position. An Unmapped pin has none (PIN-10). */
export const isMapped = <P extends UnmappedPin>(
  pin: P
): pin is Extract<P, MapPin> => 'latitude' in pin;

/**
 * The list with the Pin in place of the entry with the same id, or at the end if none has it. The
 * input list stays as it is (PIN-01, PIN-02).
 */
export const withMapPin = (pins: MapPin[], pin: MapPin): MapPin[] =>
  pins.some(({ id }) => id === pin.id)
    ? pins.map(entry => (entry.id === pin.id ? pin : entry))
    : [...pins, pin];

/**
 * What the map needs of a Pin except its Place: the span, the event type, the Person id and the parts
 * of the date (PIN-10, NFR-03). `mapPins` adds the Place to it.
 */
export const unmappedPin = (pin: SpannedPin): UnmappedPin => ({
  date1: pin.date.date1,
  // A Pin with one date has no `date2` key, as `FuzzyDate` has none.
  ...(pin.date.date2 === undefined ? {} : { date2: pin.date.date2 }),
  eventType: pin.eventType,
  id: pin.id,
  personId: pin.personId,
  qualifier: pin.date.qualifier,
  span: pin.span,
});

/**
 * What the map needs of each Pin: the position of its Place, joined by `placeId`, with the span and
 * the event type and the parts of the date (PIN-02, NFR-03). The Places go in a `Map`, so the join is one pass over each list.
 * A Pin with no Place, or whose Place is not in the list, has no position, so the function omits it.
 * A Pin with an inferred Place keeps the id of the Pin that gave it (PIN-10).
 */
export const mapPins = (pins: PlacedPin[], places: Place[]): MapPin[] => {
  const byId = new Map(places.map(place => [place.id, place]));

  return pins.flatMap(pin => {
    const place = pin.placeId === undefined ? undefined : byId.get(pin.placeId);

    return place === undefined
      ? []
      : [
          {
            ...unmappedPin(pin),
            ...(pin.inferredFrom === undefined
              ? {}
              : { inferredFrom: pin.inferredFrom }),
            latitude: place.latitude,
            longitude: place.longitude,
            placeId: place.id,
          },
        ];
  });
};
