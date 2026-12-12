'use client';

import { useState } from 'react';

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
 * The state of the "Place name" field of the Pin form (EXP-04). `typed` is the text that the user
 * typed or that a pick set; with none, the field shows the name of the Place that the Pin has on
 * the Map date: the fixed Place, or the Place of an edit while its point stays (D5). A pick keeps
 * the name and stays editable. An edit of the text drops the pick (D2). The text itself is never
 * saved (M3.3.12 D1).
 */
export const usePlaceName = ({
  edit,
  fixed,
  map,
  stays,
}: {
  edit?: PinEdit;
  fixed?: FixedPlace;
  map: PinMap;
  stays: boolean;
}) => {
  const places = usePlaces();
  const [typed, setTyped] = useState<string>();
  const [picked, setPicked] = useState<NamedPlace>();
  const currentId = fixed?.id ?? (stays ? edit?.placeId : undefined);
  const current = places.data?.find(({ id }) => id === currentId);
  const currentName = current ? nameOn(current.names, map.mapDay).name : '';
  let helper: string | undefined;

  if (picked) helper = placeLine(picked, map.polity);
  else if (typed !== undefined && typed.trim() !== '') {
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
  };
};
