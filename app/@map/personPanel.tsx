'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { useSearchMessage } from '@ks/app/@map/usePersonSearch';
import type { PersonPanelView, ShellMap } from '@ks/features/map';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { PersonId, PinId, PlaceId } from '@ks/lib/domain/ids/types.ts';
import type {
  ListedPin,
  PersonPins,
  UnmappedPin,
} from '@ks/lib/domain/pins/types.ts';

import { usePersonParam } from '@ks/app/@map/usePersonParam';
import { moveOf, outcomeOf } from '@ks/app/@map/usePersonSearch';
import { PersonPanel, PersonSheet } from '@ks/features/map';
import { nameOf } from '@ks/features/people';
import { usePersonPins, usePinsFetching } from '@ks/features/pins';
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

/** A row of the panel: a Pin with a Place, own or inferred, or an Unmapped pin (PIN-10). */
type RowPin = ListedPin | UnmappedPin;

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
  keeps: (pin: UnmappedPin) => boolean;
  lastDay: Day;
  name: string;
  onOpen: (id: string) => void;
  pin: RowPin;
  years: number;
}) => outcomeOf(firstPinOf([pin], keeps, years, lastDay), name, onOpen);

/**
 * The map move of "Edit" on a row: the move of a row click, with no `onEnd`, so no popup opens
 * (EXP-05). A Pin that the map cannot show gets none.
 */
export const editMoveOf = ({
  keeps,
  lastDay,
  pin,
  years,
}: {
  keeps: (pin: UnmappedPin) => boolean;
  lastDay: Day;
  pin: RowPin;
  years: number;
}) => {
  const first = firstPinOf([pin], keeps, years, lastDay);

  return first.kind === 'kept' || first.kind === 'hidden'
    ? moveOf(first)
    : undefined;
};

/** The row whose "Edit" opened the form. */
type Back = { personId: PersonId; pinId: PinId };

/**
 * Where the focus goes when the panel shows again: the position of the row of the same Person, or
 * `'close'` if the panel is of another Person or the Pin left the list.
 */
export const focusOf = (
  back: Back,
  id: PersonId | undefined,
  { pins, unmapped }: Pick<PersonPins, 'pins' | 'unmapped'>
): 'close' | number => {
  if (back.personId !== id) return 'close';

  // The rows are the Pins, then the Unmapped pins (PIN-10).
  const index = [...pins, ...unmapped].findIndex(
    ({ id: pinId }) => pinId === back.pinId
  );

  return index < 0 ? 'close' : index;
};

/**
 * Drops the row of `back` when the focus cannot reach it. It drops the row in these cases:
 * - another form opens before the focus moves (the add form, for example);
 * - the panel has no Person after the form of the row closes;
 * - the list of the Person fails to load and holds no rows.
 */
const useDropBack = ({
  back,
  clear,
  fetching,
  formOpen,
  id,
  query,
}: {
  back: Back | undefined;
  clear: () => void;
  fetching: boolean;
  formOpen: boolean;
  id: PersonId | undefined;
  query: PersonQuery;
}) => {
  // The row whose form has closed. A form that opens for that row later is not the form of the row.
  const closed = useRef<Back>(undefined);
  const { data, isError } = query;

  useEffect(() => {
    if (!back) return;

    if (formOpen) {
      if (closed.current === back) clear();

      return;
    }

    closed.current = back;
    if (id === undefined || (isError && !data && !fetching)) clear();
  }, [back, clear, data, fetching, formOpen, id, isError]);
};

/**
 * Moves the focus to the row when the form of a row closes and no Pins query loads (D6). A save
 * loads the Pins and the list of the Person again, so the focus waits for both. The query finds the
 * panel by its label and the "Edit" button as the last button of the row (D5).
 */
const useFocusBack = ({
  back,
  clear,
  formOpen,
  id,
  query,
}: {
  back: Back | undefined;
  clear: () => void;
  formOpen: boolean;
  id: PersonId | undefined;
  query: PersonQuery;
}) => {
  const fetching = usePinsFetching();
  const { data } = query;

  useDropBack({ back, clear, fetching, formOpen, id, query });
  useEffect(() => {
    if (formOpen || !back || !data || fetching) return;

    const panel = document.querySelector<HTMLElement>(
      'aside[aria-label="Person panel"]'
    );
    const at = focusOf(back, id, data);
    const row =
      at === 'close'
        ? undefined
        : panel
            ?.querySelector('[data-density="dense"]')
            ?.children[at]?.querySelectorAll<HTMLElement>('button');

    (row?.length
      ? row[row.length - 1]
      : panel?.querySelector<HTMLElement>('button[aria-label="Close"]')
    )?.focus();
    clear();
  }, [back, clear, data, fetching, formOpen, id]);
};

type RowArgs = {
  close: () => void;
  edit?: (id: PinId, placeId?: PlaceId) => void;
  keeps: (pin: UnmappedPin) => boolean;
  /** Closes the Person panel or sheet. A phone row tap calls it. */
  leave: () => void;
  messages: ReturnType<typeof useSearchMessage>;
  name: () => string;
  openPin: (id: string) => void;
  phone: boolean;
  remember: (pinId: PinId) => void;
  years: number;
};

/** The press on a row: the map moves as for a search pick. A phone also closes the sheet. */
const selectOf =
  (
    map: ShellMap,
    { close, keeps, leave, messages, name, openPin, phone, years }: RowArgs
  ) =>
  (pin: RowPin) => {
    const { message, move } = pinMoveOf({
      keeps,
      lastDay: map.lastDay,
      name: name(),
      onOpen: openPin,
      pin,
      years,
    });

    if (phone) leave();

    if (move) {
      close();
      map.moveTo(move);
    }

    if (message?.kind === 'filters') {
      messages.show(message);
      // The toast sits above the date sheet only when the sheet is folded.
      if (phone) map.foldSheet();
    } else messages.close();
  };

/**
 * What a press on a row does. The row sets the map as a search pick does. "Edit" moves the map the
 * same way, opens no popup, remembers the row for the focus and opens the form.
 */
export const rowActionsOf = (map: ShellMap, args: RowArgs) => {
  const { close, edit, keeps, messages, remember, years } = args;

  return {
    onEdit:
      edit &&
      ((pin: RowPin) => {
        const move = editMoveOf({ keeps, lastDay: map.lastDay, pin, years });

        close();
        if (move) map.moveTo(move);
        messages.close();
        remember(pin.id);
        // An Unmapped pin has no Place id (PIN-10).
        edit(pin.id, 'placeId' in pin ? pin.placeId : undefined);
      }),
    onSelect: selectOf(map, args),
  };
};

/**
 * The `panel` prop of a desktop shell, which is `undefined` while no Person is open, and the `sheet`
 * prop of a phone shell. The sheet stays mounted, so `Modal` returns the focus when it closes.
 */
const nodesOf = ({
  actionsOf,
  onClose,
  open,
  phone,
  view,
  years,
}: {
  actionsOf: (map: ShellMap) => ReturnType<typeof rowActionsOf>;
  onClose: () => void;
  open: boolean;
  phone: boolean;
  view: PersonPanelView;
  years: number;
}) => ({
  panel:
    open && !phone
      ? (map: ShellMap) => (
          <PersonPanel
            onClose={map.afterClose(onClose)}
            {...actionsOf(map)}
            view={view}
            years={years}
          />
        )
      : undefined,
  sheet: phone
    ? (map: ShellMap) => (
        <PersonSheet
          onClose={onClose}
          onSelect={actionsOf(map).onSelect}
          open={open}
          view={view}
          years={years}
        />
      )
    : undefined,
});

/**
 * The Person panel of the map: the open Person from the URL, the load of their Pins and the node
 * for the `panel` prop of the shell. `show` is for a name press. `panel` is `undefined` while no
 * panel is open. `forget` wraps a handler that opens a form that a row did not open.
 */
export const usePersonPanel = ({
  close,
  edit,
  formOpen,
  keeps,
  messages,
  openPin,
  phone,
  years,
}: {
  /** Closes the open Pin popup, as a search move does. */
  close: () => void;
  /** Opens the edit form. A phone has none, so a phone row has no "Edit". */
  edit?: (id: PinId, placeId?: PlaceId) => void;
  formOpen: boolean;
  keeps: (pin: UnmappedPin) => boolean;
  messages: ReturnType<typeof useSearchMessage>;
  openPin: (id: string) => void;
  /** A phone gets the modal `sheet`, and a row tap closes it. */
  phone: boolean;
  years: number;
}) => {
  const param = usePersonParam();
  const id = param.id === undefined ? undefined : parsePersonId(param.id);
  const query = usePersonPins(id);
  const view = personViewOf({ id, name: param.name, query });
  const [back, setBack] = useState<Back>();
  const clear = useCallback(() => setBack(undefined), []);

  useFocusBack({ back, clear, formOpen, id, query });

  const actionsOf = (map: ShellMap) =>
    rowActionsOf(map, {
      close,
      edit,
      keeps,
      leave: param.close,
      messages,
      // Only a loaded view has rows, so the data is there.
      name: () => nameOf(query.data!.person),
      openPin,
      phone,
      remember: pinId => setBack({ personId: id!, pinId }),
      years,
    });

  return {
    forget: <A extends unknown[]>(fn?: (...args: A) => void) =>
      fn &&
      ((...args: A) => {
        clear();
        fn(...args);
      }),
    ...nodesOf({
      actionsOf,
      onClose: param.close,
      open: param.id !== undefined,
      phone,
      view,
      years,
    }),
    show: param.show,
  };
};
