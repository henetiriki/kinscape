'use client';

import { useState } from 'react';

import type { NamesTarget } from '@ks/app/@map/types';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';

import { savePlaceNamesAction } from '@ks/app/@map/actions';
import {
  fetchPlaces,
  PlaceNamesDialog,
  useReloadPlaces,
} from '@ks/features/people';
import { fetchPinDetails, useReloadPinDetails } from '@ks/features/pins';

/**
 * The "Place names" dialog of the open Pin (EXP-04). `onNames` opens it. Each close opens the popup of
 * the same Pin again (`reopen`). A save marks the named Places and the details of the Pin as stale, so
 * the popup line, the search and the next `version` are new.
 */
export const usePlaceNames = (reopen: (pinId: MapPin['id']) => void) => {
  const reloadPlaces = useReloadPlaces();
  const reloadDetails = useReloadPinDetails();
  const [target, setTarget] = useState<NamesTarget>();

  const refresh = ({ pinId }: NamesTarget) => {
    reloadPlaces();
    reloadDetails(pinId);
  };

  const dialog = target && (
    <PlaceNamesDialog
      onClose={() => {
        setTarget(undefined);
        reopen(target.pinId);
      }}
      placeId={target.placeId}
      reload={async () => {
        const places = await fetchPlaces();
        const place = places.find(({ id }) => id === target.placeId);

        refresh(target);

        // A Place with no name is not in the list, so its `version` is in the details of its Pin.
        return place
          ? { names: place.names, version: place.version }
          : {
              names: [],
              version: (await fetchPinDetails(target.pinId)).placeVersion,
            };
      }}
      rows={target.rows}
      save={async request => {
        const result = await savePlaceNamesAction(request);

        if (result.ok) refresh(target);

        return result;
      }}
      version={target.version}
    />
  );

  return { dialog, onNames: setTarget };
};
