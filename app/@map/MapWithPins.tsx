'use client';

import type { ComponentProps } from 'react';

import { useCallback, useMemo, useState } from 'react';

import type { FilterPeople } from '@ks/features/map';
import type { FixedPlace } from '@ks/features/people';
import type { PolityPart } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type { MapPin, PinFilters } from '@ks/lib/domain/pins/types.ts';

import { useAddPin } from '@ks/app/@map/useAddPin';
import { Toast } from '@ks/app/components/feedback/Toast';
import { usePhone } from '@ks/app/components/foundation/usePhone';
import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { PinPopup, PlacedPinPopup } from '@ks/app/components/overlays/PinPopup';
import { halosLayer, MapShell, pinsLayer, polityLayer } from '@ks/features/map';
import { usePeople } from '@ks/features/people';
import { usePinDetails, usePins } from '@ks/features/pins';
import { readFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date-text.mts';
import { formatFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  byName,
  personLabel,
  surnameMatch,
} from '@ks/lib/domain/persons/list.mts';
import { chainRowsOf, savedText } from '@ks/lib/domain/pins/chain.mts';
import { NO_FILTERS, pinKeeper } from '@ks/lib/domain/pins/filters.mts';
import {
  EVENT_WINDOW_YEARS,
  nearestShownDay,
  shownDays,
  shownPins,
} from '@ks/lib/domain/pins/shown.mts';

/** The years of the Event window, from the props of its field. */
type EventWindow = NonNullable<
  ComponentProps<typeof MapShell>['eventWindow']
>['value'];

const popupStateOf = (loaded: boolean, failed: boolean) => {
  if (loaded) return 'loaded' as const;

  return failed ? ('failed' as const) : ('loading' as const);
};

/**
 * The popup of the open Pin. It asks for the details when it mounts, so the popup sends no
 * request before a click. The loading and failed states show the event type and both date lines
 * from the Pin of the map.
 */
const OpenPinPopup = ({
  onAddHere,
  onClose,
  onEdit,
  pin,
  place,
}: {
  /** Opens the panel at the Place of the Pin, with the precision from its details. */
  onAddHere?: (place: FixedPlace) => void;
  onClose: () => void;
  /** Opens the edit panel for the Pin. */
  onEdit?: (id: MapPin['id']) => void;
  pin: MapPin;
  /** The point of the Pin on a desktop; none on a phone, where the popup sits in the date sheet. */
  place?: { x: number; y: number };
}) => {
  const { data, isError, isFetching, refetch } = usePinDetails(pin.id);
  const popupState = popupStateOf(Boolean(data), isError && !isFetching);
  const shared = {
    address: data?.address,
    chain: <ChainRows rows={data ? chainRowsOf(data.chain) : 'loading'} />,
    event: pin.eventType,
    name: data && `${data.givenNames} ${data.surname}`.trim(),
    onAddHere:
      data && onAddHere
        ? () => {
            onAddHere({
              id: pin.placeId,
              latitude: pin.latitude,
              longitude: pin.longitude,
              precision: data.precision,
            });
            onClose();
          }
        : undefined,
    onClose,
    onEdit: onEdit
      ? () => {
          onEdit(pin.id);
          onClose();
        }
      : undefined,
    onRetry: () => void refetch(),
    reading: readFuzzyDate(pin),
    recorded: formatFuzzyDate(pin),
    state: popupState,
  };

  return place ? (
    <PlacedPinPopup {...shared} {...place} />
  ) : (
    <PinPopup {...shared} form='inline' />
  );
};

/** The `pin` prop of the shell for the open Pin. */
const pinProp = (
  open: MapPin,
  years: number,
  close: () => void,
  { addHere, edit }: Pick<ReturnType<typeof useAddPin>, 'addHere' | 'edit'>
): NonNullable<ComponentProps<typeof MapShell>['pin']> => ({
  open: { id: open.id, position: [open.longitude, open.latitude] },
  popup: (form, place) => (
    <OpenPinPopup
      key={open.id}
      onAddHere={addHere}
      onClose={close}
      onEdit={edit}
      pin={open}
      place={form === 'floating' ? place : undefined}
    />
  ),
  shown: shownDays(open, years),
});

/**
 * The toast after a save (PIN-05). `onSaved` sets its text from the chain; `saved` is the toast while
 * it shows. Each save has a new key, so it gets its own 4 seconds.
 */
const useSaveToast = (placed: boolean) => {
  const [text, setText] = useState<{ key: number; text: string }>();
  const onSaved = useCallback(
    (chain: PolityPart[]) =>
      setText(last => ({ key: (last?.key ?? 0) + 1, text: savedText(chain) })),
    []
  );
  const dismiss = useCallback(() => setText(undefined), []);

  return {
    onSaved,
    saved: text && (
      <Toast key={text.key} onDismiss={dismiss} placed={placed} tone='success'>
        {text.text}
      </Toast>
    ),
  };
};

/**
 * The error toast of a failed load, with "Try again". It stays hidden once dismissed; a new failure
 * has a new time, so it shows again.
 */
const useFailedToast = (
  {
    errorUpdatedAt,
    isError,
    refetch,
  }: { errorUpdatedAt: number; isError: boolean; refetch: () => unknown },
  text: string,
  placed: boolean
) => {
  const [dismissedAt, setDismissedAt] = useState(0);

  return (
    isError &&
    errorUpdatedAt !== dismissedAt && (
      <Toast
        action='Try again'
        onAction={() => void refetch()}
        onDismiss={() => setDismissedAt(errorUpdatedAt)}
        placed={placed}
        tone='error'>
        {text}
      </Toast>
    )
  );
};

const NO_PEOPLE: PersonSummary[] = [];

const SPELLINGS = 'Matches spelling variants too';

/** The Person field: "Anyone", then each Person in the order of the names. */
const peopleChoices = (people: PersonSummary[]): FilterPeople['choices'] => [
  { label: 'Anyone', value: '' },
  ...people
    .toSorted(byName)
    .map(person => ({ label: personLabel(person), value: person.id })),
];

/** The line under Surname: what it matches, and the spellings of the Persons that the tokens keep (D5). */
const surnameLine = (people: PersonSummary[], surnames: string[]): string => {
  const { spellings } = surnameMatch(people, surnames);

  return spellings.length > 0
    ? `${SPELLINGS} (${spellings.join(', ')})`
    : SPELLINGS;
};

/**
 * The Persons of the Tree, and the toast for a failed load. The query stays while the map is
 * mounted, and a Person save marks it as stale (`useReloadPeople`). The fields are disabled until
 * the Persons are there, so a token never hides each Pin for a short time (D6).
 */
const usePeopleLoad = (phone: boolean) => {
  const query = usePeople();
  const { data } = query;

  return {
    loaded: data !== undefined,
    people: data ?? NO_PEOPLE,
    toast: useFailedToast(query, 'Your people did not load.', phone),
  };
};

/**
 * The filters, the layers they draw and the `filters` prop of the shell. The filters live in state,
 * so a reload turns each chip on (MAP-10 can add the URL later). A filter that hides the open Pin
 * closes its popup. `nearest` is the day on which a kept Pin shows nearest to a day; it is
 * `undefined` until a Pin has loaded, so a Tree with no Pins gets no "No pins in {year}" notice.
 * The keeper finds the Persons that the tokens keep once for each filter change, so a filter change
 * sends no request (NFR-01).
 */
const useFilteredPins = (
  data: MapPin[] | undefined,
  years: number,
  open: MapPin | undefined,
  close: () => void,
  {
    loaded,
    people,
  }: Pick<ReturnType<typeof usePeopleLoad>, 'loaded' | 'people'>
) => {
  const [filters, setFilters] = useState<PinFilters>(NO_FILTERS);
  const keeps = useMemo(() => pinKeeper(filters, people), [filters, people]);
  const layers = useMemo(
    // The halos draw before the selection ring of the Pins layer, so the Pins layer comes first.
    () => [polityLayer, pinsLayer(data ?? [], years, keeps), halosLayer],
    [data, keeps, years]
  );
  const kept = useMemo(
    () => shownPins((data ?? []).filter(keeps), years),
    [data, keeps, years]
  );
  const choices = useMemo(() => peopleChoices(people), [people]);
  const helper = useMemo(
    () => surnameLine(people, filters.surnames),
    [people, filters.surnames]
  );

  return {
    filters: {
      nearest: data?.length
        ? (day: Day, lastDay: Day) => nearestShownDay(kept, day, lastDay)
        : undefined,
      onChange: (value: PinFilters) => {
        setFilters(value);

        if (open && !pinKeeper(value, people)(open)) close();
      },
      people: { choices, disabled: !loaded, helper },
      value: filters,
    },
    layers,
  };
};

/**
 * The map with its Pins. The Pins load once; a failed load shows an error toast with "Try again".
 * Until the Pins load, the layer holds none, so the "Pins" row reads "0 of 0". A click on a Pin
 * opens its popup (PIN-02).
 */
export const MapWithPins = (
  props: Omit<
    ComponentProps<typeof MapShell>,
    | 'action'
    | 'click'
    | 'eventWindow'
    | 'filters'
    | 'layers'
    | 'onClosePin'
    | 'onEmptyClick'
    | 'onOpenPin'
    | 'panel'
    | 'pin'
    | 'toast'
  >
) => {
  const pins = usePins();
  const { data } = pins;
  const phone = usePhone();
  const pinsToast = useFailedToast(pins, 'Your pins did not load.', phone);
  const peopleLoad = usePeopleLoad(phone);
  const { onSaved, saved } = useSaveToast(phone);
  const add = useAddPin(onSaved);
  const [openId, setOpenId] = useState<string>();
  // Nothing saves the window, so each load starts at the default (MAP-10 can add the URL later).
  const [years, setYears] = useState<EventWindow>(EVENT_WINDOW_YEARS);
  const close = useCallback(() => setOpenId(undefined), []);
  const open = data?.find(({ id }) => id === openId);
  const { filters, layers } = useFilteredPins(
    data,
    years,
    open,
    close,
    peopleLoad
  );

  return (
    <MapShell
      {...props}
      action={add.action}
      click={add.click}
      eventWindow={{ onChange: setYears, value: years }}
      filters={filters}
      layers={layers}
      onClosePin={close}
      onEmptyClick={add.onEmptyClick}
      onOpenPin={id => {
        setOpenId(id);
        add.closeClick?.();
      }}
      panel={add.panel}
      pin={open && pinProp(open, years, close, add)}
      toast={saved ?? (pinsToast || peopleLoad.toast)}
    />
  );
};
