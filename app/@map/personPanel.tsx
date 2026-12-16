'use client';

import type { useSearchMessage } from '@ks/app/@map/usePersonSearch';
import type { PersonPanelView, ShellMap } from '@ks/features/map';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { PersonId } from '@ks/lib/domain/ids/types.ts';
import type {
  ListedPin,
  MapPin,
  PersonPins,
} from '@ks/lib/domain/pins/types.ts';

import { usePersonParam } from '@ks/app/@map/usePersonParam';
import { outcomeOf } from '@ks/app/@map/usePersonSearch';
import { PersonPanel } from '@ks/features/map';
import { nameOf } from '@ks/features/people';
import { usePersonPins } from '@ks/features/pins';
import { parsePersonId } from '@ks/lib/domain/ids/ids.mts';
import { firstPinOf } from '@ks/lib/domain/pins/first-pin.mts';

/** The parts of a query result that the view reads. */
type PersonQuery = {
  data?: PersonPins;
  error: Error | null;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
};

/**
 * The state of the panel (EXP-05). An id that fails validation and a 404 give the unknown view.
 * Loaded data wins over an error, so a failed reload keeps the old rows. Any other error is the
 * failed view, and a retry asks again. `name` is the name of a name press, for the views with no data.
 */
export const personViewOf = ({
  id,
  name,
  query,
}: {
  id: PersonId | undefined;
  name?: string;
  query: PersonQuery;
}): PersonPanelView => {
  if (id === undefined) return { state: 'unknown' };

  if (query.data) return { pins: query.data, state: 'loaded' };

  if (query.isError && (query.error as { status?: number }).status === 404) {
    return { state: 'unknown' };
  }

  if (query.isError && !query.isFetching) {
    return { name, onRetry: () => void query.refetch(), state: 'failed' };
  }

  return { name, state: 'loading' };
};

/**
 * What a click on a Pin row does: the same as a search pick of that Pin (EXP-05). A kept Pin moves
 * the map and then opens its popup. A hidden Pin moves the map and gets the `filters` message. A Pin
 * the map cannot show moves nothing.
 */
export const pinMoveOf = ({
  keeps,
  lastDay,
  name,
  onOpen,
  pin,
  years,
}: {
  keeps: (pin: MapPin) => boolean;
  lastDay: Day;
  name: string;
  onOpen: (id: string) => void;
  pin: ListedPin;
  years: number;
}) => outcomeOf(firstPinOf([pin], keeps, years, lastDay), name, onOpen);

/**
 * The Person panel of the map: the open Person from the URL, the load of their Pins and the node
 * for the `panel` prop of the shell. `show` is for a name press. `panel` is `undefined` while no
 * panel is open.
 */
export const usePersonPanel = ({
  closePopup,
  keeps,
  messages,
  openPin,
  years,
}: {
  /** Closes the open Pin popup, as a search move does. */
  closePopup: () => void;
  keeps: (pin: MapPin) => boolean;
  messages: ReturnType<typeof useSearchMessage>;
  openPin: (id: string) => void;
  years: number;
}) => {
  const param = usePersonParam();
  const id = param.id === undefined ? undefined : parsePersonId(param.id);
  const query = usePersonPins(id);
  const view = personViewOf({ id, name: param.name, query });

  const panel =
    param.id === undefined
      ? undefined
      : (map: ShellMap) => (
          <PersonPanel
            onClose={map.afterClose(param.close)}
            onSelect={pin => {
              const name =
                view.state === 'loaded' ? nameOf(view.pins.person) : '';
              const { message, move } = pinMoveOf({
                keeps,
                lastDay: map.lastDay,
                name,
                onOpen: openPin,
                pin,
                years,
              });

              if (move) {
                closePopup();
                map.moveTo(move);
              }

              if (message?.kind === 'filters') messages.show(message);
              else messages.close();
            }}
            view={view}
            years={years}
          />
        );

  return { panel, show: param.show };
};
