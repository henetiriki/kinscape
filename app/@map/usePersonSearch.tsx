'use client';

import { useCallback, useMemo, useState } from 'react';

import type { PlaceMessage } from '@ks/app/@map/types';
import type { Search, SearchMap, SearchMove } from '@ks/features/map';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type {
  FirstPin,
  MapPin,
  PinFilters,
  UnmappedPin,
} from '@ks/lib/domain/pins/types.ts';
import type { NamedPlace } from '@ks/lib/domain/places/types.ts';

import { placePickOf } from '@ks/app/@map/placePick';
import { Toast } from '@ks/app/components/feedback/Toast';
import { markFilterChange } from '@ks/features/map';
import { OCEAN_ID } from '@ks/features/map';
import { nameOf, peopleGroup, placesGroup } from '@ks/features/people';
import { OCEAN_POINT, OCEAN_ZOOM } from '@ks/lib/domain/map/view.mts';
import { NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';
import { firstPinOf } from '@ks/lib/domain/pins/first-pin.mts';
import { isMapped } from '@ks/lib/domain/pins/map-pins.mts';
import { matchPlaces, rowsOn } from '@ks/lib/domain/places/find.mts';

type NextMessage = PersonMessage | PlaceMessage;

type PersonMessage = {
  kind: 'filters';
  name: string;
  /** The first Pin that the filters hide: "Clear filters" opens its popup. */
  pin?: MapPin;
};

type SearchMessage = { key: number } & NextMessage;

/**
 * The message of the search: `show` sets it, `close` removes it. `closeYear` removes only a message
 * that names the Map date (D16). It lives apart from the search so the Pin save, which
 * `MapWithPins` makes first, can close it (D15).
 */
export const useSearchMessage = () => {
  const [message, setMessage] = useState<SearchMessage>();
  const close = useCallback(() => setMessage(undefined), []);
  const closeYear = useCallback(
    () => setMessage(last => (last?.kind === 'place-jump' ? undefined : last)),
    []
  );
  const show = useCallback(
    (next: NextMessage) =>
      setMessage(last => ({ ...next, key: (last?.key ?? 0) + 1 })),
    []
  );

  return { close, closeYear, message, show };
};

type Messages = ReturnType<typeof useSearchMessage>;

/** The text of a message. */
const textOf = (message: SearchMessage): string => {
  const { name } = message;

  switch (message.kind) {
    case 'filters':
      return `Your filters hide the pins of ${name}.`;
    case 'place-filters':
      return `Your filters hide the pins at ${name}.`;
    case 'place-jump':
      return `No pins at ${name} in ${message.year}.`;
    case 'place-none':
      return `No pins at ${name}.`;
  }
};

/**
 * The move to a Pin that the map can show: its Map date and its point. An Unmapped pin goes to the
 * ocean group at `OCEAN_ZOOM` (PIN-10). A row click and "Edit" on a row both make it.
 */
export const moveOf = (
  first: Extract<FirstPin, { kind: 'hidden' | 'kept' }>
): SearchMove =>
  isMapped(first.pin)
    ? {
        day: first.day,
        position: [first.pin.longitude, first.pin.latitude],
      }
    : { day: first.day, position: OCEAN_POINT, zoom: OCEAN_ZOOM };

/**
 * What a pick does. A Person with no Pin the map can show gets no move and no message: the panel
 * says why. Hidden Pins get a move and a message. A kept Pin gets a move that opens its popup when
 * it ends. A kept Unmapped pin gets a move that opens the ocean list when it ends. A hidden Unmapped
 * pin has no end step and its message no Pin.
 */
export const outcomeOf = (
  first: FirstPin,
  name: string,
  onOpen: (id: string) => void
): { message?: PersonMessage; move?: SearchMove } => {
  if (first.kind === 'none' || first.kind === 'off-map') return {};

  const { pin } = first;
  const move = moveOf(first);

  if (first.kind === 'hidden') {
    return {
      message: { kind: 'filters', name, ...(isMapped(pin) ? { pin } : {}) },
      move,
    };
  }

  return {
    move: {
      ...move,
      onEnd: () => onOpen(isMapped(pin) ? pin.id : OCEAN_ID),
    },
  };
};

/** What a pick of a Person does: the field text, the message if one shows, and the move if the map moves. */
const personPickOf = ({
  keeps,
  lastDay,
  onOpen,
  person,
  pins,
  unmapped,
  years,
}: {
  keeps: (pin: UnmappedPin) => boolean;
  lastDay: Day;
  onOpen: (id: string) => void;
  person: PersonSummary;
  pins: MapPin[];
  unmapped: UnmappedPin[];
  years: number;
}) => {
  const text = nameOf(person);
  const own = <P extends UnmappedPin>(list: P[]) =>
    list.filter(({ personId }) => personId === person.id);
  // A Person has Pins with a Place or Unmapped pins, never both (PIN-10).
  const placed = own(pins);
  const first =
    placed.length > 0
      ? firstPinOf(placed, keeps, years, lastDay)
      : firstPinOf(own(unmapped), keeps, years, lastDay);

  return { text, ...outcomeOf(first, text, onOpen) };
};

/** What a pick of a row does: the pick of a Place or of a Person. */
const pickOf = (
  row: Parameters<Search['onPick']>[0],
  map: SearchMap,
  {
    keeps,
    onOpen,
    people,
    pins,
    places,
    unmapped,
    years,
  }: {
    pins: MapPin[];
    unmapped: UnmappedPin[];
  } & Pick<Options, 'keeps' | 'onOpen' | 'people' | 'places' | 'years'>
) =>
  row.kind === 'place'
    ? placePickOf({
        keeps,
        map,
        pins,
        place: places.find(({ id }) => id === row.id)!,
        years,
      })
    : personPickOf({
        keeps,
        lastDay: map.lastDay,
        onOpen,
        person: people.find(({ id }) => id === row.id)!,
        pins,
        unmapped,
        years,
      });

/** The button of a message and what it does, or none. */
const actionOf = (
  message: SearchMessage,
  clearFilters: (pin?: MapPin) => void
): { label: string; run: () => void } | undefined => {
  switch (message.kind) {
    case 'filters':
      return { label: 'Clear filters', run: () => clearFilters(message.pin) };
    case 'place-filters':
      return { label: 'Clear filters', run: () => clearFilters() };
    case 'place-jump':
      return { label: `Jump to ${message.pinYear}`, run: message.jump };
    default:
      return undefined;
  }
};

/** The `Toast` for the message, as the `map-search-*` boards draw it. */
const messageToast = (
  { close, message }: Messages,
  phone: boolean,
  clearFilters: (pin?: MapPin) => void
) => {
  if (!message) return undefined;

  const action = actionOf(message, clearFilters);

  return (
    <Toast
      action={action?.label}
      key={message.key}
      onAction={action?.run}
      onDismiss={close}
      placed={phone}
      tone='info'>
      {textOf(message)}
    </Toast>
  );
};

type Options = {
  /** The filters change. It does not mark the change or close the message. */
  filters: (value: PinFilters) => void;
  keeps: (pin: UnmappedPin) => boolean;
  messages: Messages;
  /** Closes the open popup. */
  onClose: () => void;
  /** Opens the popup of a Pin. */
  onOpen: (id: string) => void;
  /** Opens the Person panel on a desktop, or the Person sheet on a phone, with the name of the pick (EXP-05). */
  onPerson: (id: string, name: string) => void;
  people: PersonSummary[];
  phone: boolean;
  pins: MapPin[] | undefined;
  /** The named Places of the Tree. */
  places: NamedPlace[];
  /** The Persons, the Places and the Pins loaded with no error (D4, D9). */
  ready: boolean;
  /** The Unmapped pins of the Tree (PIN-10). */
  unmapped: undefined | UnmappedPin[];
  years: number;
};

/** The result groups. The text matches wait for a new text, so a Map date change runs only `rowsOn` and the lookups. */
const useResults = (
  people: PersonSummary[],
  places: NamedPlace[],
  text: string
) => {
  const group = useMemo(() => peopleGroup(people, text), [people, text]);
  const matched = useMemo(() => matchPlaces(places, text), [places, text]);

  return useCallback<Search['results']>(
    map => [group, placesGroup(rowsOn(matched, map.mapDay), map.polity)],
    [group, matched]
  );
};

/** "Clear filters" of the message: it clears every filter, and opens the popup of the first hidden Pin. */
const clearOf =
  (filters: Options['filters'], onOpen: Options['onOpen']) =>
  (pin?: MapPin) => {
    markFilterChange();
    filters(NO_FILTERS);

    if (pin) onOpen(pin.id);
  };

/**
 * The search of Persons and Places on the map (EXP-04). The text lives here. A pick of a Person
 * sets the field to the name. On a desktop, it finds the first Pin of the Person. It then gives the
 * move that the shell makes, or sets a message. On a phone, it opens the Person sheet and gives no
 * move and no message (M3.4.10 D3). A pick of a Place centres the map and keeps the Map date (D4), with a
 * message if no kept Pin shows on it. An empty field closes the message (D12, D19), and a typed
 * letter keeps it (D11).
 */
export const usePersonSearch = ({
  filters,
  keeps,
  messages,
  onClose,
  onOpen,
  onPerson,
  people,
  phone,
  pins,
  places,
  ready,
  unmapped,
  years,
}: Options) => {
  const [text, setText] = useState('');
  const { close, closeYear, show } = messages;
  const results = useResults(people, places, text);

  const onChange = (next: string) => {
    setText(next);

    if (next === '') close();
  };

  const onPick: Search['onPick'] = (row, map) => {
    // A phone Person pick opens the sheet and moves nothing (M3.4.10 D3): the sheet holds the rows.
    if (phone && row.kind === 'person') {
      const name = nameOf(people.find(({ id }) => id === row.id)!);

      setText(name);
      close();
      onPerson(row.id, name);

      return { message: false };
    }

    const pick = pickOf(row, map, {
      keeps,
      onOpen,
      people,
      pins: pins!,
      places,
      unmapped: unmapped ?? [],
      years,
    });

    setText(pick.text);

    const { message } = pick;

    if (message) show(message);
    else close();

    if (row.kind === 'person') onPerson(row.id, pick.text);

    // A move leaves the open popup behind. A Place pick always moves, even if the camera stays.
    if (pick.move) onClose();

    return { message: message !== undefined, move: pick.move };
  };

  return {
    search: {
      disabled: !ready,
      empty: 'No people or places match',
      onChange,
      onMapDay: closeYear,
      onPick,
      results,
      value: text,
    } satisfies Search,
    toast: messageToast(messages, phone, clearOf(filters, onOpen)),
  };
};
