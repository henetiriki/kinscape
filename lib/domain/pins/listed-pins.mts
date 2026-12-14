import type { PolityLookup } from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { ListedPin, SpannedPin } from '#ks/lib/domain/pins/types.ts';
import type { NamedPlace } from '#ks/lib/domain/places/types.ts';

import { chainOf } from '#ks/lib/domain/pins/chain.mts';
import { mapPins } from '#ks/lib/domain/pins/map-pins.mts';
import { byPinOrder, orderDaysOf } from '#ks/lib/domain/pins/order.mts';
import { nameOn } from '#ks/lib/domain/places/name-on.mts';

/**
 * The Pins of one Person for their panel, in order (EXP-05): each `MapPin` with its chain (PIN-05) and
 * the name of its Place, if the Place has one. The name is the one valid on the first day of the Pin's
 * order days, so a row keeps its name when the slider moves. A Pin whose Place is not in `places` has
 * no position, so `mapPins` omits it.
 */
export const listedPins = (
  pins: SpannedPin[],
  places: NamedPlace[],
  lookup: PolityLookup
): ListedPin[] => {
  const placeById = new Map(places.map(place => [place.id, place]));
  const pinById = new Map(pins.map(pin => [pin.id, pin]));

  return mapPins(pins, places)
    .map((pin): ListedPin => {
      // `mapPins` keeps only a Pin with a Place and a source Pin.
      const place = placeById.get(pin.placeId)!;
      const chain = chainOf(pinById.get(pin.id)!, pin.span, place, lookup);

      return place.names.length === 0
        ? { ...pin, chain }
        : {
            ...pin,
            chain,
            placeName: nameOn(place.names, orderDaysOf(pin).validFrom).name,
          };
    })
    .toSorted(byPinOrder);
};
