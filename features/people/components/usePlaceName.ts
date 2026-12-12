'use client';

import { useState } from 'react';

import type { ClickPoint } from '@ks/app/components/overlays/types';
import type {
  FixedPlace,
  PinEdit,
  PinMap,
} from '@ks/features/people/components/types.ts';
import type { NamedPlace } from '@ks/lib/domain/places/types.ts';

import { placeLine } from '@ks/features/people/components/searchRows';
import { usePlaces } from '@ks/features/people/query';
import { nameOn } from '@ks/lib/domain/places/name-on.mts';

const NO_PLACES: NamedPlace[] = [];

/**
 * Whether a Place lies at the stored point of the edited Pin. The edit takes its Place id from the
 * cached map pin, and its point from a fresh query. If another tab moved the Pin, the two differ,
 * and the id no longer names the Place of the point.
 */
export const atPinPoint = (
  place: Pick<NamedPlace, 'latitude' | 'longitude'>,
  point?: Pick<NamedPlace, 'latitude' | 'longitude'>
) => point?.latitude === place.latitude && point.longitude === place.longitude;

/**
 * The state of the "Place name" field of the Pin form (EXP-04). `typed` is the text that the user
 * typed or that a pick set. With no `typed`, the field shows the name that the Pin's Place has on
 * the Map date. That Place is the fixed Place, or the Place of an edit while its point stays (D5).
 * A pick keeps the name, and the field stays editable. An edit of the text drops the pick (D2). A
 * new `point` from a map click also drops it.
 *
 * With no pick, the text names a Place (M3.3.13). That Place is a new point, or a fixed Place or the
 * Place of an edit that has no name. `name` is the trimmed text for that Place, and undefined for an
 * empty text or any other case. A Place has no name if the loaded named Places do not hold it.
 */
export const usePlaceName = ({
  edit,
  editPoint,
  fixed,
  map,
  point,
  stays,
}: {
  edit?: PinEdit;
  /** The stored point of the edited Pin. */
  editPoint?: Pick<NamedPlace, 'latitude' | 'longitude'>;
  fixed?: FixedPlace;
  map: PinMap;
  /** The point of the last map click. */
  point?: ClickPoint;
  stays: boolean;
}) => {
  const places = usePlaces();
  const [typed, setTyped] = useState<string>();
  const [picked, setPicked] = useState<NamedPlace>();
  const [seen, setSeen] = useState(point);
  const currentId = fixed?.id ?? (stays ? edit?.placeId : undefined);
  const current = places.data?.find(
    place =>
      place.id === currentId &&
      (fixed !== undefined || atPinPoint(place, editPoint))
  );

  // A click on the map sets the point that the user sees, so it drops the pick that hid it (D2).
  if (point !== seen) {
    setSeen(point);

    if (point) setPicked(undefined);
  }
  const currentName = current ? nameOn(current.names, map.mapDay).name : '';
  // The helper "Name this place" waits for the Places: before then, a named Place looks unnamed.
  const unnamed =
    places.data !== undefined &&
    currentId !== undefined &&
    !places.data.some(place => place.id === currentId);
  const text = (typed ?? currentName).trim();
  const newPoint = currentId === undefined;
  let helper: string | undefined;

  if (picked) helper = placeLine(picked, map.polity);
  else if (unnamed) helper = 'Name this place';
  else if (newPoint && text !== '') {
    helper = `A new Place named ${text}`;
  } else if (typed !== undefined && typed.trim() !== '') {
    helper = 'Pick a place from the list';
  } else if (typed === undefined && current) {
    helper = placeLine(current, map.polity);
  }

  return {
    /** The name of the fixed Place on the Map date, or an empty text if it has none. */
    fixedName: currentName,
    helper,
    /** The field is disabled while the Places load, and after a failed load (D6). */
    loading: places.isPending || places.isError,
    /** The name that a save gives its Place: the trimmed text of a Place that the text names. */
    name: !picked && (newPoint || unnamed) && text !== '' ? text : undefined,
    onPick: (place: NamedPlace, name: string) => {
      setPicked(place);
      setTyped(name);
    },
    onType: (text: string) => {
      setPicked(undefined);
      setTyped(text);
    },
    picked,
    places: places.data ?? NO_PLACES,
    text: typed ?? currentName,
    /** Whether the text names a fixed Place or the Place of an edit that has no name. */
    unnamed,
  };
};
