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
  form: 'floating' | 'inline';
  place?: { x: number; y: number };
} & Omit<Args, 'open' | 'openPin' | 'phone'>;

type Remembered = { id: string; later: string[]; saves: number };

/** The row to focus after the form closes: the same row after Cancel, else the next row that stays (D14). */
const afterForm = (kept: string[], remembered: Remembered, saved: boolean) => {
  if (!saved) return kept.includes(remembered.id) ? remembered.id : undefined;

  return remembered.later.find(id => kept.includes(id));
};

/**
 * The focus of the list (D10, D11, D14). Once, on mount after a press on the group, Close. After a
 * form closes and the Pins stop loading: "Give a place" of the same row after Cancel; after a
 * Save, "Give a place" of the next row that stays, else Close, else the left panel.
 */
const useListFocus = ({
  consumePress,
  formOpen,
  rows,
  saves,
  settled,
}: {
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

    if (!target || formOpen || !settled) return;

    remembered.current = undefined;

    const saved = saves > target.saves;
    const kept = rows.map(({ id }) => id);
    const next = afterForm(kept, target, saved);

    if (next !== undefined) focusOf(giveSelector(next));
    else if (!saved) return;
    else if (kept.length > 0) focusOf(CLOSE_SELECTOR);
    else focusPanel();
  }, [formOpen, rows, saves, settled]);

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

/**
 * The popup of the ocean list. It closes the list when no row is left, and puts the focus where
 * the list says.
 */
const OceanPopup = ({
  close,
  consumePress,
  day,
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
    consumePress,
    formOpen,
    rows: pins,
    saves,
    settled,
  });

  useEffect(() => {
    if (pins.length === 0) close();
  }, [close, pins.length]);

  const onClose = () => {
    close();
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
          popup: (form, day, place) => (
            <OceanPopup
              {...rest}
              close={close}
              consumePress={consumePress}
              day={day}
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
