'use client';

import type { KeyboardEvent, RefObject } from 'react';

import { useId, useMemo, useRef } from 'react';

import type { PolityAt } from '@ks/app/components/overlays/types';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { FoundPlace, NamedPlace } from '@ks/lib/domain/places/types.ts';

import { TextField } from '@ks/app/components/forms/TextField';
import {
  optionId,
  SearchResults,
} from '@ks/app/components/overlays/SearchResults';
import { useDismiss } from '@ks/app/components/overlays/useDismiss';
import { useListKeys } from '@ks/app/components/overlays/useListKeys';
import { placesGroup } from '@ks/features/people/components/searchRows';
import { matchPlaces, rowsOn } from '@ks/lib/domain/places/find.mts';

type PlaceFieldProps = {
  /** The Map date: the rows show the name and the Polity on it (D4). */
  day: Day;
  /** The field is disabled while the Places load, and after a failed load (D6). */
  disabled?: boolean;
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
  { day, onPick, onType, places, text }: PlaceFieldProps,
  wrap: RefObject<HTMLDivElement | null>
) => {
  const listId = useId();
  const matched = useMemo(() => matchPlaces(places, text), [places, text]);
  const found = useMemo(() => rowsOn(matched, day), [matched, day]);
  const choose = (place: FoundPlace) => onPick(place.place, place.name);
  const keys = useListKeys(Math.min(found.length, 5), index =>
    choose(found[index]!)
  );
  const { open, setOpen } = keys;

  // A press outside the field and its list closes the list.
  useDismiss(open, () => setOpen(false), { outside: wrap });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (keys.onKeyDown(event) || event.key !== 'Escape' || !open) return;

    // The panel stays open: its Esc listener reads `defaultPrevented`.
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
  };
  const onChange = (value: string) => {
    // An empty text has nothing to list.
    if (value.trim() === '') setOpen(false);
    else keys.onType();

    onType(value);
  };

  const pick = (row: FoundPlace) => {
    choose(row);
    setOpen(false);
  };

  return {
    active: keys.active,
    found,
    listId,
    onChange,
    onKeyDown,
    open,
    pick,
    setOpen,
  };
};

/**
 * The "Place name" field of the Pin form (EXP-04). Typing lists the named Places that match, as the
 * "Places" group of the map search does (5 rows and a "more" line). Down and Up move the active row,
 * Enter or a press picks it, and Esc closes the list. The text and the pick belong to the caller.
 */
export const PlaceField = (props: PlaceFieldProps) => {
  const wrap = useRef<HTMLDivElement>(null);
  const list = usePlaceList(props, wrap);
  const { disabled, helper, polity, text } = props;
  const group = placesGroup(list.found, polity);
  const activeRow = group.rows[list.active];
  const activeId = activeRow ? optionId(list.listId, activeRow.id) : undefined;

  return (
    <div ref={wrap}>
      <TextField
        aria-activedescendant={activeId}
        aria-autocomplete='list'
        aria-controls={list.open ? list.listId : undefined}
        aria-expanded={list.open}
        aria-haspopup='listbox'
        autoComplete='off'
        disabled={disabled}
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
          onPick={row =>
            list.pick(list.found.find(f => f.place.id === row.id)!)
          }
        />
      )}
    </div>
  );
};
