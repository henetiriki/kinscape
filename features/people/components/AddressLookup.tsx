'use client';

import type { ChangeEvent, KeyboardEvent, RefObject } from 'react';

import { useEffect, useId, useRef, useState } from 'react';

import type { ResultGroup } from '@ks/app/components/overlays/types';
import type { LookUp } from '@ks/features/people/components/types.ts';
import type { Suggestion } from '@ks/lib/domain/places/types.ts';

import { LookupField } from '@ks/app/components/forms/LookupField';
import {
  optionId,
  SearchResults,
} from '@ks/app/components/overlays/SearchResults';
import { useDismiss } from '@ks/app/components/overlays/useDismiss';
import { useListKeys } from '@ks/app/components/overlays/useListKeys';
import { PRECISION_OPTIONS } from '@ks/features/people/components/pin-messages.ts';

type AddressLookupProps = {
  /** The Look up button is disabled while the Place is fixed (D5). */
  disabled?: boolean;
  error?: string;
  onLookUp: LookUp;
  /** Called with the suggestion that the user picks. */
  onPick: (suggestion: Suggestion) => void;
};

/** The second line of a row: the town, the province and the precision. */
const lineOf = ({ precision, province, town }: Suggestion) =>
  [
    town,
    province,
    PRECISION_OPTIONS.find(({ value }) => value === precision)!.label,
  ]
    .filter(Boolean)
    .join(' · ');

/** The one group of the list. It has no heading: the list is named "Address matches". */
const groupOf = (found: Suggestion[]): ResultGroup => ({
  id: 'address',
  rows: found.map((suggestion, index) => ({
    id: String(index),
    kind: 'place' as const,
    props: { line: lineOf(suggestion), name: suggestion.name },
  })),
});

// The call and its answer. A call counter drops an answer that an edit of the address outdates (D9).
// It also drops an answer that arrives after the form unmounts: the refs are then empty.
const useCall = (onLookUp: LookUp, onAnswer: (found: Suggestion[]) => void) => {
  const calls = useRef(0);
  const [busy, setBusy] = useState(false);

  useEffect(
    () => () => {
      calls.current += 1;
    },
    []
  );

  return {
    busy,
    drop: () => {
      calls.current += 1;
      setBusy(false);
    },
    run: async (address: string) => {
      calls.current += 1;

      const own = calls.current;

      setBusy(true);

      const answer = await onLookUp(address).catch(() => undefined);

      if (own !== calls.current) return;

      setBusy(false);
      onAnswer(answer?.ok ? answer.value : []);
    },
  };
};

const useAddressList = (
  onLookUp: LookUp,
  onPick: (suggestion: Suggestion) => void,
  wrap: RefObject<HTMLDivElement | null>
) => {
  const [found, setFound] = useState<Suggestion[]>([]);
  const keys = useListKeys(found.length, index => onPick(found[index]!));
  const { onShow, setOpen } = keys;
  const call = useCall(onLookUp, answer => {
    setFound(answer);

    // An empty answer and a failed call show no list (GEO.5 adds their messages).
    if (answer.length === 0) {
      setOpen(false);

      return;
    }

    onShow();

    // The focus moves to the field only from the button, the field or nowhere. A user who has gone on
    // to another field keeps the caret there.
    const { activeElement } = document;

    if (
      activeElement === document.body ||
      wrap.current!.contains(activeElement)
    ) {
      wrap.current!.querySelector('input')!.focus();
    }
  });

  useDismiss(keys.open, () => setOpen(false), { outside: wrap });

  return { call, clear: () => setFound([]), found, keys, setOpen };
};

// The text of the field, and what Look up and the keys do with it. An edit closes the list and drops
// a pending answer and the rows of the last one (D9). With no rows, the arrow keys open no list. With
// the list closed, Enter looks up the address and does not save the form (D7).
const useAddressInput = (
  { call, clear, found, keys, setOpen }: ReturnType<typeof useAddressList>,
  disabled?: boolean
) => {
  const [text, setText] = useState('');
  const empty = text.trim() === '';
  const lookUp = () => {
    if (!disabled && !empty && !call.busy) void call.run(text.trim());
  };

  return {
    empty,
    lookUp,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      call.drop();
      clear();
      setOpen(false);
      setText(event.target.value);
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if ((found.length > 0 && keys.onKeyDown(event)) || keys.onEscape(event)) {
        return;
      }

      if (event.key === 'Enter' && !keys.open) {
        event.preventDefault();
        lookUp();
      }
    },
    text,
  };
};

/**
 * The "Address as recorded" field of the add form, with its Look up button and the list "Address
 * matches" (PIN-01). A press, or Enter with the list closed, sends the address. Down and Up move the
 * active row, Enter or a press picks it, and Esc or a press outside closes the list. An edit of the
 * address closes the list and drops a pending answer. The text stays a form field named `address`.
 */
export const AddressLookup = ({
  disabled,
  error,
  onLookUp,
  onPick,
}: AddressLookupProps) => {
  const wrap = useRef<HTMLDivElement>(null);
  const listId = useId();
  const list = useAddressList(onLookUp, onPick, wrap);
  const { call, found, keys, setOpen } = list;
  const input = useAddressInput(list, disabled);
  const group = groupOf(found);
  const active = keys.open ? group.rows[keys.active] : undefined;
  const activeId = active ? optionId(listId, active.id) : undefined;

  return (
    <div ref={wrap}>
      <LookupField
        aria-activedescendant={activeId}
        aria-autocomplete='list'
        aria-controls={keys.open ? listId : undefined}
        aria-expanded={keys.open}
        aria-haspopup='listbox'
        autoComplete='off'
        busy={call.busy}
        error={error}
        label='Address as recorded'
        lookUpDisabled={disabled || input.empty}
        name='address'
        onBlur={() => setOpen(false)}
        onChange={input.onChange}
        onKeyDown={input.onKeyDown}
        onLookUp={input.lookUp}
        role='combobox'
        value={input.text}>
        {keys.open && (
          <SearchResults
            activeId={activeId}
            empty='No addresses match'
            groups={[group]}
            id={listId}
            label='Address matches'
            onPick={row => {
              onPick(found[Number(row.id)]!);
              setOpen(false);
            }}
          />
        )}
      </LookupField>
    </div>
  );
};
