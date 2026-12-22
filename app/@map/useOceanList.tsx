'use client';

import type { ComponentProps } from 'react';

import { useCallback, useEffect, useMemo, useRef } from 'react';

import type { MapShell } from '@ks/features/map';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type { UnmappedPin } from '@ks/lib/domain/pins/types.ts';

import { PlacedAt } from '@ks/app/components/overlays/PlacedAt';
import {
  CLOSE_SELECTOR,
  focusPanel,
  giveSelector,
  GROUP_SELECTOR,
  OCEAN_ID,
  OceanList,
} from '@ks/features/map';
import { nameOf } from '@ks/features/people';
import { usePinsFetching } from '@ks/features/pins';
import { asDay } from '@ks/lib/domain/boundaries/model.mts';
import { readFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date-text.mts';
import { formatFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { OCEAN_POINT } from '@ks/lib/domain/map/view.mts';
import { oceanRows } from '@ks/lib/domain/pins/ocean-list.mts';
import { shownPins } from '@ks/lib/domain/pins/shown.mts';

type Rows = ComponentProps<typeof OceanList>['rows'];
type ShellPin = NonNullable<ComponentProps<typeof MapShell>['pin']>;

/** The place of the floating list: right of the group, past its edge. */
const AT_GROUP = {
  clear: GROUP_SELECTOR,
  fit: true,
  gap: 'popup-gap',
  side: 'right',
} as const;

const focusOf = (selector: string) =>
  document.querySelector<HTMLElement>(selector)?.focus();

type Args = {
  /** Closes the list. */
  close: () => void;
  /** True while a Pin form is open: the names and "Give a place" are plain text (D9). */
  formOpen: boolean;
  /** Opens the edit form of a Pin with "Place not known" off. A phone has none. */
  give?: (id: UnmappedPin['id']) => void;
  keeps: (pin: UnmappedPin) => boolean;
  /** True while the Persons load, so a row shows a loading bar. */
  loading: boolean;
  onPerson: (id: string, name: string) => void;
  /** True while the list is open. */
  open: boolean;
  openPin: (id: string) => void;
  people: PersonSummary[];
  phone: boolean;
  /** How many Pins have saved. A rise since "Give a place" marks a Save, not a Cancel. */
  saves: number;
  unmapped: undefined | UnmappedPin[];
  years: number;
};

type PopupArgs = {
  /** True once after a press on the group opened the list. */
  consumePress: () => boolean;
  day: number;
  /** Folds the date sheet on a phone; the inline X calls it. */
  fold?: () => void;
  form: 'floating' | 'inline';
  place?: { x: number; y: number };
} & Omit<Args, 'open' | 'openPin' | 'phone'>;

type Remembered = {
  cancelled?: boolean;
  id: string;
  later: string[];
  saves: number;
};

/** Focuses "Give a place" of the next row that stays, else Close, else the left panel (D14). */
const focusNext = ({ later }: Remembered, kept: string[]) => {
  const next = later.find(id => kept.includes(id));

  if (next !== undefined) focusOf(giveSelector(next));
  else if (kept.length > 0) focusOf(CLOSE_SELECTOR);
  else focusPanel();
};

/**
 * Moves the focus after the form of `target` closes. It returns the target that still waits:
 * after Cancel, a Save in flight can still remove the row, and the focus with it.
 */
const afterForm = (
  target: Remembered,
  kept: string[],
  saves: number
): Remembered | undefined => {
  const stays = kept.includes(target.id);

  if (target.cancelled) {
    if (stays) return target;

    if (document.activeElement === document.body) focusNext(target, kept);
  } else if (saves > target.saves) {
    focusNext(target, kept);
  } else if (stays) {
    focusOf(giveSelector(target.id));

    return { ...target, cancelled: true };
  }

  return undefined;
};

/**
 * The focus and the end of the list (D10, D11, D14). Once, on mount after a press on the group, it
 * focuses Close. After a form closes and the Pins stop loading, it focuses "Give a place" of the
 * same row after Cancel, or the next place after a Save. It closes the list when no row is left.
 */
const useListFocus = ({
  close,
  consumePress,
  formOpen,
  rows,
  saves,
  settled,
}: {
  close: () => void;
  consumePress: () => boolean;
  formOpen: boolean;
  rows: { id: string }[];
  saves: number;
  settled: boolean;
}) => {
  const remembered = useRef<Remembered>(undefined);

  useEffect(() => {
    if (consumePress()) focusOf(CLOSE_SELECTOR);
  }, [consumePress]);

  useEffect(() => {
    const target = remembered.current;

    // A "Give a place" in progress keeps the list, until the focus has a place to go.
    if (target && (formOpen || !settled)) return;

    const kept = rows.map(({ id }) => id);

    if (target) remembered.current = afterForm(target, kept, saves);

    if (kept.length === 0) close();
  }, [close, formOpen, rows, saves, settled]);

  return (id: string, later: string[]) => {
    remembered.current = { id, later, saves };
  };
};

const rowsOf = (
  pins: ({ id: UnmappedPin['id'] } & UnmappedPin)[],
  names: Map<PersonSummary['id'], PersonSummary>,
  { give, loading, onPerson }: Pick<Args, 'give' | 'loading' | 'onPerson'>,
  remember: (id: string, later: string[]) => void
): Rows =>
  pins.map((pin, index) => {
    const person = names.get(pin.personId);
    const name = person && nameOf(person);

    return {
      event: pin.eventType,
      id: pin.id,
      loading: loading && !person,
      name,
      onGive:
        give &&
        (() => {
          remember(
            pin.id,
            pins.slice(index + 1).map(({ id }) => id)
          );
          give(pin.id);
        }),
      onName: person && (() => onPerson(person.id, name!)),
      reading: readFuzzyDate(pin),
      recorded: formatFuzzyDate(pin),
    };
  });

/** The popup of the ocean list. */
const OceanPopup = ({
  close,
  consumePress,
  day,
  fold,
  form,
  formOpen,
  keeps,
  place,
  saves,
  unmapped,
  years,
  ...args
}: PopupArgs) => {
  const shown = useMemo(
    () => shownPins((unmapped ?? []).filter(keeps), years),
    [keeps, unmapped, years]
  );
  const names = useMemo(
    () => new Map(args.people.map(person => [person.id, person])),
    [args.people]
  );
  const pins = useMemo(
    () => oceanRows(shown, asDay(day), names),
    [day, names, shown]
  );
  const settled = !usePinsFetching();
  const remember = useListFocus({
    close,
    consumePress,
    formOpen,
    rows: pins,
    saves,
    settled,
  });

  const onClose = () => {
    close();
    fold?.();
    focusOf(GROUP_SELECTOR);
  };
  const list = (
    <OceanList
      form={form}
      locked={formOpen}
      onClose={onClose}
      rows={rowsOf(pins, names, args, remember)}
    />
  );

  return form === 'floating' ? (
    <PlacedAt {...AT_GROUP} {...place!}>
      {list}
    </PlacedAt>
  ) : (
    list
  );
};

/**
 * The ocean list as the `pin` prop of the shell, while it is open (PIN-10). It is the open Pin with
 * the id `OCEAN_ID` at the ocean group, so the shell gives it each rule of a popup. `onOpenPin`
 * wraps the shell's: a press on the group focuses Close, and a move end does not (D10).
 */
export const useOceanList = ({
  close,
  open,
  openPin,
  phone,
  ...rest
}: Args): { onOpenPin: (id: string) => void; pin?: ShellPin } => {
  const pressed = useRef(false);
  const consumePress = useCallback(() => {
    const was = pressed.current;

    pressed.current = false;

    return was;
  }, []);

  return {
    onOpenPin: (id: string) => {
      if (id === OCEAN_ID && !open) pressed.current = true;

      openPin(id);
    },
    pin: open
      ? {
          open: { id: OCEAN_ID, position: OCEAN_POINT },
          ownEscape: true,
          popup: (form, day, place, fold) => (
            <OceanPopup
              {...rest}
              close={close}
              consumePress={consumePress}
              day={day}
              fold={fold}
              form={form}
              give={phone ? undefined : rest.give}
              place={place}
            />
          ),
          shown: { validFrom: asDay(0), validTo: null },
        }
      : undefined,
  };
};
