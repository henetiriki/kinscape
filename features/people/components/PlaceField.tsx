'use client';

import type { KeyboardEvent, RefObject } from 'react';

import { useId, useMemo, useRef } from 'react';

import type { PolityAt } from '@ks/app/components/overlays/types';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { NamedPlace } from '@ks/lib/domain/places/types.ts';

import { TextField } from '@ks/app/components/forms/TextField';
import {
  optionId,
  SearchResults,
} from '@ks/app/components/overlays/SearchResults';
import { useDismiss } from '@ks/app/components/overlays/useDismiss';
import { useListKeys } from '@ks/app/components/overlays/useListKeys';
import { placesGroup } from '@ks/features/people/components/searchRows';
import { matchPlaces, rowsOn } from '@ks/lib/domain/places/find.mts';

import styles from '@ks/features/people/components/PinForm.module.css';

type PlaceFieldProps = {
  /** The Map date: the rows show the name and the Polity on it (D4). */
  day: Day;
  /** The field is disabled while the Places load, and after a failed load (D6). */
  disabled?: boolean;
  /** The error under the field. */
  error?: string;
  /** The line under the field. */
  helper?: string;
  /** Called with the Place of the row that the user picks, and the name of the row. */
  onPick: (place: NamedPlace, name: string) => void;
  /** Called with the text that the user typed. */
  onType: (text: string) => void;
  /** Each named Place of the Tree. */
  places: readonly NamedPlace[];
  polity: PolityAt;
  text: string;
};

// The list state: the matched rows, the keys and the close steps. The list sits in the flow under
// the field, as the board draws it, so the scrolling panel body never clips it.
const usePlaceList = (
  { day, onPick, onType, places, polity, text }: PlaceFieldProps,
  wrap: RefObject<HTMLDivElement | null>
) => {
  const listId = useId();
  const matched = useMemo(() => matchPlaces(places, text), [places, text]);
  // The group cuts the rows, so the keys count the rows that the list draws.
  const { found, group } = useMemo(() => {
    const rows = rowsOn(matched, day);

    return { found: rows, group: placesGroup(rows, polity) };
  }, [matched, day, polity]);
  const choose = (id: string) => {
    const row = found.find(({ place }) => place.id === id)!;

    onPick(row.place, row.name);
  };
  const keys = useListKeys(group.rows.length, index =>
    choose(group.rows[index]!.id)
  );
  const { open, setOpen } = keys;

  // A press outside the field and its list closes the list.
  useDismiss(open, () => setOpen(false), { outside: wrap });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!keys.onKeyDown(event)) keys.onEscape(event);
  };
  const onChange = (value: string) => {
    // An empty text has nothing to list.
    if (value.trim() === '') setOpen(false);
    else keys.onType();

    onType(value);
  };

  const pick = (id: string) => {
    choose(id);
    setOpen(false);
  };

  return {
    active: keys.active,
    group,
    listId,
    onChange,
    onKeyDown,
    open,
    pick,
    setOpen,
  };
};

/**
 * The "Place name" field of the Pin form (EXP-04). The text in the field lists the named Places that
 * match, as the "Places" group of the map search does (5 rows and a "more" line). Down and Up move
 * the active row, Enter or a press picks it, and Esc closes the list. The text and the pick belong to
 * the caller.
 */
export const PlaceField = (props: PlaceFieldProps) => {
  const wrap = useRef<HTMLDivElement>(null);
  const list = usePlaceList(props, wrap);
  const { disabled, error, helper, text } = props;
  const { group } = list;
  const activeRow = group.rows[list.active];
  const activeId = activeRow ? optionId(list.listId, activeRow.id) : undefined;

  return (
    // The `stack` gap sits between the field and its open list, as the board draws it.
    <div className={styles.stack} ref={wrap}>
      <TextField
        aria-activedescendant={activeId}
        aria-autocomplete='list'
        aria-controls={list.open ? list.listId : undefined}
        aria-expanded={list.open}
        aria-haspopup='listbox'
        autoComplete='off'
        disabled={disabled}
        error={error}
        helper={helper}
        label='Place name'
        onBlur={() => list.setOpen(false)}
        onChange={event => list.onChange(event.target.value)}
        onKeyDown={list.onKeyDown}
        placeholder='Search or name a place'
        role='combobox'
        spellCheck={false}
        value={text}
      />
      {list.open && (
        <SearchResults
          activeId={activeId}
          empty='No places match'
          groups={[group]}
          id={list.listId}
          label='Places'
          onPick={row => list.pick(row.id)}
        />
      )}
    </div>
  );
};
