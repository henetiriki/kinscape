import type { PlaceMessage } from '@ks/app/@map/types';
import type { SearchMap, SearchMove } from '@ks/features/map';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';
import type { NamedPlace } from '@ks/lib/domain/places/types.ts';

import { yearOf } from '@ks/lib/domain/map/map-date.mts';
import { inMaxBounds } from '@ks/lib/domain/map/view.mts';
import { placePinsOf } from '@ks/lib/domain/pins/place-pins.mts';
import { nameOn } from '@ks/lib/domain/places/name-on.mts';

/** What a Place pick does: the field text, the message if one shows, and the move of the map. */
type PlacePick = {
  message?: PlaceMessage;
  move: SearchMove;
  text: string;
};

/**
 * What a pick of a Place does (EXP-04). The field shows the name on the Map date. The Map date
 * stays, and the camera moves only to a Place inside `MAX_BOUNDS` (D4, D8). `pins` are the Pins of
 * the Tree. A Place with no kept Pin on the Map date gets a message (D1, D2).
 */
export const placePickOf = ({
  keeps,
  map,
  pins,
  place,
  years,
}: {
  keeps: (pin: MapPin) => boolean;
  map: SearchMap;
  pins: readonly MapPin[];
  place: NamedPlace;
  years: number;
}): PlacePick => {
  const { name } = nameOn(place.names, map.mapDay);
  const found = placePinsOf(
    pins.filter(({ placeId }) => placeId === place.id),
    keeps,
    years,
    map.mapDay,
    map.lastDay
  );
  const move: SearchMove = inMaxBounds(place)
    ? { position: [place.longitude, place.latitude] }
    : {};

  if (found.kind === 'shown') return { move, text: name };

  if (found.kind === 'jump') {
    const { day } = found;

    return {
      message: {
        jump: () => map.setMapDay(day),
        kind: 'place-jump',
        name,
        pinYear: yearOf(day),
        year: yearOf(map.mapDay),
      },
      move,
      text: name,
    };
  }

  return {
    message: {
      kind: found.kind === 'hidden' ? 'place-filters' : 'place-none',
      name,
    },
    move,
    text: name,
  };
};
