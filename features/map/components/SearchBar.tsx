'use client';

import type {
  ChangeEvent,
  CSSProperties,
  FocusEvent,
  KeyboardEvent,
  ReactNode,
  RefObject,
} from 'react';

import { useId, useRef } from 'react';

import type { ResultRow } from '@ks/app/components/overlays/types';
import type { SearchFieldProps, SearchList } from '@ks/features/map/types';

import { TextField } from '@ks/app/components/forms/TextField';
import { Wordmark } from '@ks/app/components/foundation/Wordmark';
import {
  optionId,
  SearchResults,
} from '@ks/app/components/overlays/SearchResults';
import { useDismiss } from '@ks/app/components/overlays/useDismiss';
import { useListKeys } from '@ks/app/components/overlays/useListKeys';
import { useVisualBottom } from '@ks/features/map/components/useVisualBottom';

import styles from '@ks/features/map/components/SearchBar.module.css';

const NAME = 'Search people and places';

// Sets the value the way typing does, so a controlled field hears the change.
const clear = (input: HTMLInputElement) => {
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )!.set!.call(input, '');
  input.dispatchEvent(new Event('input', { bubbles: true }));
};

// Esc clears the text and stops there, so the browser's own clear doesn't also fire; with none it leaves the field.
const onEscape = (event: KeyboardEvent<HTMLInputElement>) => {
  const input = event.currentTarget;

  if (input.value) {
    event.preventDefault();
    clear(input);
  } else input.blur();
};

type InputProps = Omit<SearchFieldProps, keyof SearchList>;

// The list state of the search: the keys, the close steps and the combobox attributes of the field.
const useSearchList = (
  {
    defaultOpen,
    onPick,
    results,
  }: Pick<SearchList, 'defaultOpen' | 'onPick' | 'results'>,
  { onBlur, onChange }: Pick<InputProps, 'onBlur' | 'onChange'>,
  form: RefObject<HTMLFormElement | null>
) => {
  const listId = useId();
  const rows = results?.flatMap(group => group.rows) ?? [];
  const keys = useListKeys(
    rows.length,
    index => onPick!(rows[index]!),
    defaultOpen
  );
  const open = results !== undefined && keys.open;
  const { setOpen } = keys;
  const activeRow = rows[keys.active];

  // A press outside the form closes the list. The list is inside the form.
  useDismiss(open, () => setOpen(false), { outside: form });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (results && keys.onKeyDown(event)) return;
    if (event.key !== 'Escape') return;

    if (open) {
      // The first Esc closes the list and keeps the text.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else onEscape(event);
  };

  return {
    activeId: activeRow ? optionId(listId, activeRow.id) : undefined,
    field: results
      ? {
          'aria-activedescendant': activeRow
            ? optionId(listId, activeRow.id)
            : undefined,
          'aria-autocomplete': 'list' as const,
          'aria-controls': open ? listId : undefined,
          'aria-expanded': open,
          onBlur: (event: FocusEvent<HTMLInputElement>) => {
            setOpen(false);
            onBlur?.(event);
          },
          onChange: (event: ChangeEvent<HTMLInputElement>) => {
            // An empty field has nothing to list, so the Esc that clears it leaves the list closed.
            if (event.target.value) keys.onType();
            else setOpen(false);
            onChange?.(event);
          },
          role: 'combobox',
        }
      : {},
    listId,
    onKeyDown,
    open,
    pick: (row: ResultRow) => {
      setOpen(false);
      onPick!(row);
    },
  };
};

const Fields = ({
  account,
  form,
  input,
}: {
  account?: ReactNode;
  form: 'bar' | 'pill';
  input: InputProps;
}) =>
  form === 'bar' ? (
    <>
      <Wordmark size='s' />
      <span
        aria-hidden='true'
        className={styles.divider}
        data-testid='divider'
      />
      <span className={styles.field}>
        <TextField
          hideLabel
          label={NAME}
          placeholder={NAME}
          shortcut='/'
          type='search'
          {...input}
        />
      </span>
    </>
  ) : (
    <>
      <Wordmark iconOnly size='s' />
      <input
        aria-label={NAME}
        className={styles.input}
        placeholder={NAME}
        type='search'
        {...input}
      />
      {account}
    </>
  );

/**
 * The map's search. `bar` is the desktop form: the Wordmark, a divider and the field, which owns "/".
 * `pill` is the phone's: the icon, the bare field and an `account` slot. With `results`, the field is
 * a combobox and the list hangs under the form (EXP-04): Down and Up move the active row, Enter picks
 * it. The first Esc closes the list, the next clears the text and the last leaves the field.
 */
export const SearchBar = ({
  account,
  defaultOpen,
  empty,
  form,
  onPick,
  results,
  ...rest
}: {
  /** The pill's trailing slot: the Avatar. */
  account?: ReactNode;
  form: 'bar' | 'pill';
} & SearchFieldProps) => {
  const formRef = useRef<HTMLFormElement>(null);
  const list = useSearchList(
    { defaultOpen, onPick, results } as SearchList,
    { onBlur: rest.onBlur, onChange: rest.onChange },
    formRef
  );
  const input = { ...rest, ...list.field, onKeyDown: list.onKeyDown };
  const resultsRef = useRef<HTMLDivElement>(null);
  // The pill list ends above the soft keyboard; the bar list keeps its height.
  const space = useVisualBottom(resultsRef, list.open && form === 'pill');
  const maxHeight =
    form === 'pill' && space !== undefined
      ? ({ '--results-max-height': `${space}px` } as CSSProperties)
      : undefined;

  return (
    <form
      className={form === 'bar' ? styles.bar : styles.pill}
      onSubmit={event => event.preventDefault()}
      ref={formRef}
      role='search'>
      <Fields account={account} form={form} input={input} />
      {list.open && (
        <div
          className={styles.results}
          data-testid='results'
          ref={resultsRef}
          style={maxHeight}>
          <SearchResults
            activeId={list.activeId}
            empty={empty!}
            groups={results!}
            id={list.listId}
            label='Search results'
            onPick={list.pick}
          />
        </div>
      )}
    </form>
  );
};
