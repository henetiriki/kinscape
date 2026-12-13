'use client';

import { useRef, useState } from 'react';

import type { NamesTarget } from '@ks/app/@map/types';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';

import { savePlaceNamesAction } from '@ks/app/@map/actions';
import { PlaceNamesDialog, useReloadPlaces } from '@ks/features/people';
import { fetchPinDetails, useReloadPinDetails } from '@ks/features/pins';

/**
 * The "Place names" dialog of the open Pin (EXP-04). `onNames` opens it. Each close opens the popup
 * of the same Pin again (`reopen`). A save marks the named Places and the details of each Pin as
 * stale. The popup line, the search and the next `version` are then new.
 */
export const usePlaceNames = (reopen: (pinId: MapPin['id']) => void) => {
  const reloadPlaces = useReloadPlaces();
  const reloadDetails = useReloadPinDetails();
  const [open, setOpen] = useState<{ key: number; target: NamesTarget }>();
  const opened = useRef(0);

  const refresh = () => {
    reloadPlaces();
    reloadDetails();
  };

  const dialog = open && (
    <PlaceNamesDialog
      // Each open mounts a new dialog, so no row of an earlier open stays.
      key={open.key}
      onClose={() => {
        setOpen(undefined);
        reopen(open.target.pinId);
      }}
      placeId={open.target.placeId}
      reload={async () => {
        // The names and the `version` of one read, as the details of the Pin give them.
        const details = await fetchPinDetails(open.target.pinId);

        refresh();

        return { names: details.placeNames, version: details.placeVersion };
      }}
      rows={open.target.rows}
      save={async request => {
        const result = await savePlaceNamesAction(request);

        if (result.ok) refresh();

        return result;
      }}
      version={open.target.version}
    />
  );

  return {
    dialog,
    onNames: (target: NamesTarget) => {
      opened.current += 1;
      setOpen({ key: opened.current, target });
    },
  };
};
