'use client';

import { useEffect } from 'react';

import type { PolityAt } from '@ks/app/components/overlays/types';
import type { FixedPlace } from '@ks/features/people';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';

import { useAddPin } from '@ks/app/@map/useAddPin';
import { MapFrame } from '@ks/app/screens/map-frame';
import { MAP_DATE } from '@ks/lib/design/samples.mts';

// The boards draw no save toast.
/* v8 ignore next -- a dev screen never saves */
const noop = () => {};

/**
 * The Polity of the boards: west of 25°E is the Cape Colony, and east of it the Orange Free State.
 * The dev screens load no boundaries, so this stands in for `chain.polityAt` of the map.
 */
export const boardPolity: PolityAt = ({ longitude }) =>
  longitude < 25 ? 'Cape Colony' : 'Orange Free State';

/**
 * The boards of the add-pin form are `map-add-pin` and `pin-form*`; the boards of the edit form are
 * `pin-edit*`. This page shows the real "Add a pin" button and panel in `MapFrame`. `MapFrame`
 * draws the search bar and the dock as the boards do. A `state` in `e2e/design-states.ts` opens and
 * fills the panel. With a `place`, the panel opens at that Place on mount, as "Add a pin here"
 * does. With a `pinId`, the edit panel opens on mount at the Pin's `placeId`, as "Edit" does. The
 * panel gets the `MAP_DATE` of the boards and `boardPolity`. All data is synthetic.
 */
export const PinFormScreen = ({
  pinId,
  place,
  placeId,
}: {
  pinId?: MapPin['id'];
  place?: FixedPlace;
  placeId?: string;
}) => {
  const { action, addHere, edit, panel } = useAddPin(noop);

  useEffect(() => {
    if (place) addHere?.(place);
  }, [addHere, place]);

  useEffect(() => {
    if (pinId) edit?.(pinId, placeId!);
  }, [edit, pinId, placeId]);

  return (
    <MapFrame
      action={action}
      panel={panel?.({ mapDay: MAP_DATE, polity: boardPolity })}
    />
  );
};
