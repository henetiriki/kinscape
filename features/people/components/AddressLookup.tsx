'use client';

import type { ChangeEvent, KeyboardEvent, RefObject } from 'react';

import { useEffect, useId, useRef, useState } from 'react';

import type { ResultGroup, ResultRow } from '@ks/app/components/overlays/types';
import type { LookUp } from '@ks/features/people/components/types.ts';
import type { Suggestion } from '@ks/lib/domain/places/types.ts';

import { Alert } from '@ks/app/components/feedback/Alert';
import { LookupField } from '@ks/app/components/forms/LookupField';
import { LookupCredit } from '@ks/app/components/overlays/LookupCredit';
import {
  optionId,
  SearchResults,
} from '@ks/app/components/overlays/SearchResults';
import { useDismiss } from '@ks/app/components/overlays/useDismiss';
import { useListKeys } from '@ks/app/components/overlays/useListKeys';
import { PRECISION_OPTIONS } from '@ks/features/people/components/pin-messages.ts';

type AddressLookupProps = {
  /** The saved address that the field starts with. */
  defaultValue?: string;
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

/** What the last call answered with, when there are no rows: no match, or no answer (D6). */
type Notice = 'none' | 'unavailable';

const NO_MATCH = 'No places match this address';
const UNAVAILABLE =
  'Address lookup is not available now. Click the map or type coordinates.';

// The call and its answer. A call counter drops an answer that an edit of the address outdates (D9).
// It also drops an answer that arrives after the form unmounts: the refs are then empty. A failed or
// thrown call is `'unavailable'`.
const useCall = (
  onLookUp: LookUp,
  onAnswer: (found: 'unavailable' | Suggestion[]) => void
) => {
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
      onAnswer(answer?.ok ? answer.value : 'unavailable');
    },
  };
};

const useAddressList = (
  onLookUp: LookUp,
  onPick: (suggestion: Suggestion) => void,
  wrap: RefObject<HTMLDivElement | null>
) => {
  const [found, setFound] = useState<Suggestion[]>([]);
  const [notice, setNotice] = useState<Notice>();
  const keys = useListKeys(found.length, index => onPick(found[index]!));
  const { onShow, setOpen } = keys;
  const call = useCall(onLookUp, answer => {
    if (answer === 'unavailable') {
      setFound([]);
      setNotice('unavailable');
      setOpen(false);

      return;
    }

    setFound(answer);
    setNotice(answer.length === 0 ? 'none' : undefined);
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

  return {
    call,
    clear: () => {
      setFound([]);
      setNotice(undefined);
    },
    found,
    keys,
    notice,
    setOpen,
  };
};

// The text of the field, and what Look up and the keys do with it. An edit closes the list and drops
// a pending answer and the rows of the last one (D9). With no rows, the arrow keys open no list. With
// the list closed, Enter looks up the address and does not save the form (D7).
const useAddressInput = (
  { call, clear, found, keys, setOpen }: ReturnType<typeof useAddressList>,
  disabled?: boolean,
  defaultValue = ''
) => {
  const [text, setText] = useState(defaultValue);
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

/** Whether the element in `box` holds `target`. A list with no credit line has no box. */
const holds = (
  box: RefObject<HTMLElement | null>,
  target: EventTarget | null
) => target instanceof Node && box.current?.contains(target) === true;

const Warning = () => <Alert tone='warning'>{UNAVAILABLE}</Alert>;

/** A press on a row picks its suggestion and closes the list. */
const pickRow = (
  found: Suggestion[],
  row: ResultRow,
  onPick: (suggestion: Suggestion) => void,
  setOpen: (open: boolean) => void
) => {
  onPick(found[Number(row.id)]!);
  setOpen(false);
};

/**
 * The credit line under the rows. The focus can go back to the field from its link. Anywhere else
 * closes the list.
 */
const Credit = ({
  credit,
  setOpen,
  wrap,
}: {
  credit: RefObject<HTMLDivElement | null>;
  setOpen: (open: boolean) => void;
  wrap: RefObject<HTMLDivElement | null>;
}) => (
  <div
    onBlur={event => {
      if (
        !holds(credit, event.relatedTarget) &&
        event.relatedTarget !== wrap.current!.querySelector('input')
      ) {
        setOpen(false);
      }
    }}
    ref={credit}>
    <LookupCredit />
  </div>
);

/**
 * The "Address as recorded" field of the add form, with its Look up button and the list "Address
 * matches" (PIN-01). A press, or Enter with the list closed, sends the address. Down and Up move the
 * active row, Enter or a press picks it, and Esc or a press outside closes the list. An edit of the
 * address closes the list and drops a pending answer. The text stays a form field named `address`.
 * An empty answer shows "No places match this address" in the list, and "unavailable" or a thrown
 * call shows a warning (GEO.5). A list with rows ends with the credit line, which the arrow keys skip.
 * A press or Tab on its link keeps the list open.
 */
export const AddressLookup = ({
  defaultValue,
  disabled,
  error,
  onLookUp,
  onPick,
}: AddressLookupProps) => {
  const wrap = useRef<HTMLDivElement>(null);
  const credit = useRef<HTMLDivElement>(null);
  const listId = useId();
  const list = useAddressList(onLookUp, onPick, wrap);
  const { call, found, keys, notice, setOpen } = list;
  const input = useAddressInput(list, disabled, defaultValue);
  const group = groupOf(found);
  const active = keys.open ? group.rows[keys.active] : undefined;
  const activeId = active ? optionId(listId, active.id) : undefined;
  const listed = keys.open && (found.length > 0 || notice === 'none');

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
        onBlur={event => {
          if (!holds(credit, event.relatedTarget)) setOpen(false);
        }}
        onChange={input.onChange}
        onKeyDown={input.onKeyDown}
        onLookUp={input.lookUp}
        role='combobox'
        value={input.text}>
        {listed && (
          <SearchResults
            activeId={activeId}
            empty={NO_MATCH}
            footer={
              found.length > 0 ? (
                <Credit credit={credit} setOpen={setOpen} wrap={wrap} />
              ) : undefined
            }
            groups={[group]}
            id={listId}
            label='Address matches'
            onPick={row => pickRow(found, row, onPick, setOpen)}
          />
        )}
        {notice === 'unavailable' && <Warning />}
      </LookupField>
    </div>
  );
};
