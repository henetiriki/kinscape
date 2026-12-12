'use client';

import { useCallback, useMemo, useState } from 'react';

import type { Search, SearchMove } from '@ks/features/map';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type {
  FirstPin,
  MapPin,
  PinFilters,
} from '@ks/lib/domain/pins/types.ts';

import { Toast } from '@ks/app/components/feedback/Toast';
import { markFilterChange } from '@ks/features/map';
import { peopleGroup } from '@ks/features/people';
import { NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';
import { firstPinOf } from '@ks/lib/domain/pins/first-pin.mts';

type SearchMessage = {
  key: number;
  kind: 'filters' | 'none' | 'off-map';
  name: string;
  /** The first Pin that the filters hide: "Clear filters" opens its popup. */
  pin?: MapPin;
};

/**
 * The message of the search: `show` sets it, `close` removes it. It lives apart from the search so
 * the Pin save, which `MapWithPins` sets up first, can close it (D15).
 */
export const useSearchMessage = () => {
  const [message, setMessage] = useState<SearchMessage>();
  const close = useCallback(() => setMessage(undefined), []);
  const show = useCallback(
    (next: Omit<SearchMessage, 'key'>) =>
      setMessage(last => ({ ...next, key: (last?.key ?? 0) + 1 })),
    []
  );

  return { close, message, show };
};

type Messages = ReturnType<typeof useSearchMessage>;

const TEXT = {
  filters: (name: string) => `Your filters hide the pins of ${name}.`,
  none: (name: string) => `${name} has no pins yet.`,
  'off-map': (name: string) => `${name} has no pins on the map.`,
} as const;

const nameOf = ({ givenNames, surname }: PersonSummary) =>
  `${givenNames} ${surname}`.trim();

/**
 * What a pick does. A Person with no Pin the map can show gets a message and no move. Hidden Pins
 * get a move and a message. A kept Pin gets a move that opens its popup when it ends.
 */
const outcomeOf = (
  first: FirstPin,
  name: string,
  onOpen: (id: string) => void
): { message?: Omit<SearchMessage, 'key'>; move?: SearchMove } => {
  if (first.kind === 'none' || first.kind === 'off-map') {
    return { message: { kind: first.kind, name } };
  }

  const { day, pin } = first;
  const position: [number, number] = [pin.longitude, pin.latitude];

  return first.kind === 'hidden'
    ? { message: { kind: 'filters', name, pin }, move: { day, position } }
    : { move: { day, onEnd: () => onOpen(pin.id), position } };
};

/** The `Toast` for the message, as the `map-search-*` boards draw it. */
const messageToast = (
  { close, message }: Messages,
  phone: boolean,
  clearFilters: (pin: MapPin) => void
) =>
  message && (
    <Toast
      action={message.kind === 'filters' ? 'Clear filters' : undefined}
      key={message.key}
      onAction={() => clearFilters(message.pin!)}
      onDismiss={close}
      placed={phone}
      tone='info'>
      {TEXT[message.kind](message.name)}
    </Toast>
  );

type Options = {
  /** The change of the filters, with no mark and no close of the message. */
  filters: (value: PinFilters) => void;
  keeps: (pin: MapPin) => boolean;
  messages: Messages;
  /** Closes the open popup. */
  onClose: () => void;
  /** Opens the popup of a Pin. */
  onOpen: (id: string) => void;
  people: PersonSummary[];
  phone: boolean;
  pins: MapPin[] | undefined;
  /** The Persons and the Pins loaded with no error (D9). */
  ready: boolean;
  years: number;
};

/**
 * The search of Persons on the map (EXP-04). The text lives here. A pick finds the first Pin of the
 * Person, sets the field to the name and gives the move that the shell makes, or sets a message.
 * An empty field closes the message (D12, D19), and typing keeps it (D11).
 */
export const usePersonSearch = ({
  filters,
  keeps,
  messages,
  onClose,
  onOpen,
  people,
  phone,
  pins,
  ready,
  years,
}: Options) => {
  const [text, setText] = useState('');
  const { close, show } = messages;
  const results = useMemo(() => [peopleGroup(people, text)], [people, text]);

  const onChange = (next: string) => {
    setText(next);

    if (next === '') close();
  };

  const onPick: Search['onPick'] = (row, lastDay) => {
    const person = people.find(({ id }) => id === row.id)!;
    const name = nameOf(person);
    const { message, move } = outcomeOf(
      firstPinOf(
        pins!.filter(({ personId }) => personId === person.id),
        keeps,
        years,
        lastDay
      ),
      name,
      onOpen
    );

    setText(name);

    if (message) show(message);
    else close();

    // A move leaves the open popup behind.
    if (move) onClose();

    return move;
  };

  return {
    search: {
      disabled: !ready,
      empty: 'No people or places match',
      onChange,
      onPick,
      results,
      value: text,
    } satisfies Search,
    toast: messageToast(messages, phone, pin => {
      markFilterChange();
      filters(NO_FILTERS);
      onOpen(pin.id);
    }),
  };
};
