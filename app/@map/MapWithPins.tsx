'use client';

import type { ComponentProps } from 'react';

import { useCallback, useMemo, useRef, useState } from 'react';

import type { NamesTarget } from '@ks/app/@map/types';
import type { PinPlace } from '@ks/app/components/overlays/types';
import type { FixedPlace } from '@ks/features/people';
import type { PolityPart } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type {
  MapPin,
  PinDetails,
  PinFilters,
  UnmappedPin,
} from '@ks/lib/domain/pins/types.ts';
import type { NamedPlace } from '@ks/lib/domain/places/types.ts';
import type { ParentLink } from '@ks/lib/domain/relationships/types.ts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

import { usePersonPanel } from '@ks/app/@map/personPanel';
import { useAddPin } from '@ks/app/@map/useAddPin';
import { useOceanList } from '@ks/app/@map/useOceanList';
import {
  usePersonSearch,
  useSearchMessage,
} from '@ks/app/@map/usePersonSearch';
import { usePlaceNames } from '@ks/app/@map/usePlaceNames';
import { Toast } from '@ks/app/components/feedback/Toast';
import { usePhone } from '@ks/app/components/foundation/usePhone';
import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { PinPopup, PlacedPinPopup } from '@ks/app/components/overlays/PinPopup';
import {
  areaLayer,
  districtLayer,
  halosLayer,
  MapShell,
  OCEAN_ID,
  pinsLayer,
  polityLayer,
  useErrorToast,
} from '@ks/features/map';
import {
  nameOf,
  useParentLinks,
  usePeople,
  usePlaces,
} from '@ks/features/people';
import { usePinDetails, usePins, useUnmappedPins } from '@ks/features/pins';
import { readFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date-text.mts';
import { formatFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { peopleChoices, surnameLine } from '@ks/lib/domain/persons/list.mts';
import { chainRowsOf, savedText } from '@ks/lib/domain/pins/chain.mts';
import { NO_FILTERS, pinKeeper } from '@ks/lib/domain/pins/filters.mts';
import {
  EVENT_WINDOW_YEARS,
  nearestShownDay,
  shownDays,
  shownPins,
} from '@ks/lib/domain/pins/shown.mts';
import { EMPTY_ROW, rowsOf } from '@ks/lib/domain/places/name-rows.mts';
import { pinPlaceOn } from '@ks/lib/domain/places/pin-place.mts';
import { fanPinName } from '@ks/lib/ui/EventGlyph';

/** The years of the Event window, from the props of its field. */
type EventWindow = NonNullable<
  ComponentProps<typeof MapShell>['eventWindow']
>['value'];

const popupStateOf = (loaded: boolean, failed: boolean) => {
  if (loaded) return 'loaded' as const;

  return failed ? ('failed' as const) : ('loading' as const);
};

/**
 * The Place line of the popup (EXP-04). On a desktop, once the Places load, it opens the dialog. The
 * rows and the `version` come from the details of the Pin: one read gave both. A Place with no name
 * opens one empty row. Until the Places load, a named Place would read as no name, so the line has
 * no `onOpen` then.
 */
const placeLineOf = ({
  data,
  day,
  onClose,
  onNames,
  pin,
  places,
}: {
  data?: PinDetails;
  day: Day;
  onClose: () => void;
  onNames?: (target: NamesTarget) => void;
  pin: MapPin;
  places?: NamedPlace[];
}): PinPlace | undefined => {
  const named = pinPlaceOn(places, pin.placeId, day);
  const target = places &&
    data && {
      rows: data.placeNames.length ? rowsOf(data.placeNames) : [EMPTY_ROW],
      version: data.placeVersion,
    };

  if (!onNames || !target) return named;

  return {
    ...named,
    onOpen: () => {
      onNames({ pinId: pin.id, placeId: pin.placeId, ...target });
      onClose();
    },
  };
};

/** The press of the name in a loaded popup: it opens the panel of the Person (EXP-05). */
const nameLinkOf = (
  data: PinDetails | undefined,
  personId: string,
  onPerson?: (id: string, name: string) => void
) => (data && onPerson ? () => onPerson(personId, nameOf(data)) : undefined);

/** The props of each popup of a Pin: the dates, the Person, the address and the state. */
const commonOf = ({
  data,
  onClose,
  onPerson,
  pin,
  popupState,
  refetch,
}: {
  data?: PinDetails;
  onClose: () => void;
  onPerson?: (id: string, name: string) => void;
  pin: MapPin;
  popupState: ReturnType<typeof popupStateOf>;
  refetch: () => unknown;
}) => ({
  address: data?.address,
  event: pin.eventType,
  name: data && nameOf(data),
  onClose,
  onName: nameLinkOf(data, pin.personId, onPerson),
  onRetry: () => void refetch(),
  reading: readFuzzyDate(pin),
  recorded: formatFuzzyDate(pin),
  state: popupState,
});

/** The `inferred` prop of the popup: the name of the Pin that gave the Place, and "Give a place" on a desktop. */
const inferredOf = (giver?: MapPin, onGive?: () => void) => ({
  from:
    giver &&
    fanPinName({ event: giver.eventType, reading: readFuzzyDate(giver) }),
  onGive,
});

/** True when the Place of the Pin comes from another Pin (PIN-10). */
const isInferred = (pin: MapPin) => pin.inferredFrom !== undefined;

/** What "Edit" and "Give a place" do: open the edit panel for the Pin, and close the popup. */
const editOf = ({
  onClose,
  onEdit,
  pin,
}: {
  onClose: () => void;
  onEdit?: (
    id: MapPin['id'],
    placeId?: MapPin['placeId'],
    give?: boolean
  ) => void;
  pin: MapPin;
}) =>
  onEdit
    ? () => {
        // An inferred Place is not the Pin's own, so the form gets no Place id for it. Its link is "Give a place" (D8).
        onEdit(
          pin.id,
          isInferred(pin) ? undefined : pin.placeId,
          isInferred(pin) || undefined
        );
        onClose();
      }
    : undefined;

/** The props of a popup of a Pin with its own Place: the chain, the Place line, "Add a pin here" and "Edit". */
const ownPlaceOf = ({
  data,
  day,
  edit,
  onAddHere,
  onClose,
  onNames,
  pin,
  places,
}: {
  data?: PinDetails;
  day: Day;
  edit?: () => void;
  onAddHere?: (place: FixedPlace) => void;
  onClose: () => void;
  onNames?: (target: NamesTarget) => void;
  pin: MapPin;
  places?: NamedPlace[];
}) => ({
  chain: <ChainRows rows={data ? chainRowsOf(data.chain) : 'loading'} />,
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
  onEdit: edit,
  place: placeLineOf({ data, day, onClose, onNames, pin, places }),
});

/**
 * The popup of the open Pin. It asks for the details when it mounts, so the popup sends no
 * request before a click. The loading and failed states show the event type and both date lines
 * from the Pin of the map.
 */
const OpenPinPopup = ({
  day,
  giver,
  onAddHere,
  onClose,
  onEdit,
  onNames,
  onPerson,
  pin,
  place,
  places,
}: {
  /** The Map date, which picks the name of the Place line. */
  day: Day;
  /** The Pin that gave the Place of an inferred Pin; none for a Pin with its own Place, or when the Pins do not hold it. */
  giver?: MapPin;
  /** Opens the panel at the Place of the Pin, with the precision from its details. */
  onAddHere?: (place: FixedPlace) => void;
  onClose: () => void;
  /** Opens the edit panel for the Pin, with the id of its own Place. */
  onEdit?: (
    id: MapPin['id'],
    placeId?: MapPin['placeId'],
    give?: boolean
  ) => void;
  /** Opens the "Place names" dialog on a desktop. A phone edits no name. */
  onNames?: (target: NamesTarget) => void;
  /** Opens the Person panel or sheet for the Person of the Pin, with their name. */
  onPerson?: (id: string, name: string) => void;
  pin: MapPin;
  /** The point of the Pin on a desktop; none on a phone, where the popup sits in the date sheet. */
  place?: { x: number; y: number };
  /** The named Places once they load; none before, and none after a failed load (D7). */
  places?: NamedPlace[];
}) => {
  const { data, isError, isFetching, refetch } = usePinDetails(pin.id);
  const popupState = popupStateOf(Boolean(data), isError && !isFetching);
  const edit = editOf({ onClose, onEdit, pin });
  const common = commonOf({
    data,
    onClose,
    onPerson,
    pin,
    popupState,
    refetch,
  });
  // A Pin with an inferred Place has no chain, no Place line, no "Add a pin here" and no "Edit" (PIN-05).
  const shared = isInferred(pin)
    ? { ...common, inferred: inferredOf(giver, place ? edit : undefined) }
    : {
        ...common,
        ...ownPlaceOf({
          data,
          day,
          edit,
          onAddHere,
          onClose,
          onNames,
          pin,
          places,
        }),
      };

  return place ? (
    <PlacedPinPopup {...shared} {...place} />
  ) : (
    <PinPopup {...shared} form='inline' />
  );
};

/** The Pin that gave the Place of `pin`, from the cached Pins (PIN-10). None for a Pin with its own Place. */
const giverOf = (pin: MapPin, pins: MapPin[] | undefined) =>
  pin.inferredFrom === undefined
    ? undefined
    : pins?.find(({ id }) => id === pin.inferredFrom);

/** The `pin` prop of the shell for the open Pin. */
const pinProp = (
  open: MapPin,
  years: number,
  close: () => void,
  { addHere, edit }: Pick<ReturnType<typeof useAddPin>, 'addHere' | 'edit'>,
  places: NamedPlace[] | undefined,
  {
    onNames,
    onPerson,
    pins,
  }: {
    /** The Pins of the Tree, where the giver of an inferred Place is. */
    pins: MapPin[] | undefined;
  } & Pick<ComponentProps<typeof OpenPinPopup>, 'onNames' | 'onPerson'>
): NonNullable<ComponentProps<typeof MapShell>['pin']> => ({
  open: { id: open.id, position: [open.longitude, open.latitude] },
  popup: (form, day, place, fold) => (
    <OpenPinPopup
      day={day}
      giver={giverOf(open, pins)}
      key={open.id}
      onAddHere={addHere}
      onClose={
        fold
          ? () => {
              close();
              fold();
            }
          : close
      }
      onEdit={edit}
      onNames={form === 'floating' ? onNames : undefined}
      onPerson={onPerson}
      pin={open}
      place={form === 'floating' ? place : undefined}
      places={places}
    />
  ),
  shown: shownDays(open, years),
});

/**
 * The toast after a save (PIN-05). `onSaved` sets its text from the chain; `saved` is the toast while
 * it shows. No two saves share a key, so each gets its own 4 seconds. A toast removes only itself:
 * its timer can fire after the next save and before the render. A save calls `onSave` first: it
 * closes the search message, so the save toast shows alone (D15).
 */
const useSaveToast = (placed: boolean, onSave: () => void) => {
  const [text, setText] = useState<{ key: number; text: string }>();
  const saves = useRef(0);
  const onSaved = useCallback(
    (chain: PolityPart[]) => {
      onSave();
      saves.current += 1;
      setText({ key: saves.current, text: savedText(chain) });
    },
    [onSave]
  );
  const key = text?.key;
  const dismiss = useCallback(
    () => setText(last => (last?.key === key ? undefined : last)),
    [key]
  );

  return {
    onSaved,
    saved: text && (
      <Toast key={text.key} onDismiss={dismiss} placed={placed} tone='success'>
        {text.text}
      </Toast>
    ),
  };
};

/** The error toast of a failed query. A new failure has a new time, so the toast shows again after a dismiss. */
const useFailedToast = (
  {
    errorUpdatedAt,
    isError,
    refetch,
  }: { errorUpdatedAt: number; isError: boolean; refetch: () => unknown },
  text: string,
  placed: boolean
) =>
  useErrorToast(
    { failed: isError, key: errorUpdatedAt, retry: () => void refetch() },
    text,
    placed
  );

const NO_PEOPLE: PersonSummary[] = [];

/**
 * The Persons of the Tree, and the toast for a failed load. The fields are ready only with Persons
 * that loaded: not before the first load, so a token never hides each Pin for a short time (D6), and
 * not after a failed reload, which keeps the old Persons (D3).
 */
const usePeopleLoad = (phone: boolean) => {
  const query = usePeople();
  const { data, isError } = query;

  return {
    /** True until the first load ends, so the ocean list shows loading bars. */
    loading: data === undefined && !isError,
    people: data ?? NO_PEOPLE,
    ready: data !== undefined && !isError,
    toast: useFailedToast(query, 'Your people did not load.', phone),
  };
};

const NO_PLACES: NamedPlace[] = [];

/**
 * The named Places of the Tree, and the toast for a failed load. The search is ready only with
 * Places that loaded, as the Persons are (D4, D13).
 */
const usePlacesLoad = (phone: boolean) => {
  const query = usePlaces();
  const { data, isError } = query;

  const ready = data !== undefined && !isError;

  return {
    /** The Places for the popup line: none until they load, and none after a failed load (D7). */
    loaded: ready ? data : undefined,
    places: data ?? NO_PLACES,
    ready,
    toast: useFailedToast(query, 'Your places did not load.', phone),
  };
};

const NO_LINKS: ParentLink[] = [];

/**
 * The parent links of the Tree, and the toast for a failed load. Branch is ready only with links
 * that loaded, as the Persons are (D4).
 */
const useLinksLoad = (phone: boolean) => {
  const query = useParentLinks();
  const { data, isError } = query;

  return {
    links: data ?? NO_LINKS,
    ready: data !== undefined && !isError,
    toast: useFailedToast(query, 'Your family links did not load.', phone),
  };
};

/**
 * The function that gives the day on which a kept Pin or Unmapped pin shows nearest to a day. It is
 * `undefined` until a Pin or an Unmapped pin has loaded, so a Tree with neither gets no notice.
 */
const useNearest = (
  data: MapPin[] | undefined,
  unmapped: undefined | UnmappedPin[],
  keeps: (pin: UnmappedPin) => boolean,
  years: number
) => {
  const kept = useMemo(
    () => [
      ...shownPins((data ?? []).filter(keeps), years),
      ...shownPins((unmapped ?? []).filter(keeps), years),
    ],
    [data, keeps, unmapped, years]
  );

  return data?.length || unmapped?.length
    ? (day: Day, lastDay: Day) => nearestShownDay(kept, day, lastDay)
    : undefined;
};

/** The layers of the map, in the order of the Layers panel. */
const useLayers = (
  districts: Validity[],
  {
    data,
    keeps,
    pinsLoading,
    unmapped,
  }: {
    data: MapPin[] | undefined;
    keeps: (pin: UnmappedPin) => boolean;
    pinsLoading: boolean;
    unmapped: undefined | UnmappedPin[];
  },
  years: number
) =>
  useMemo(() => {
    const counted = pinsLayer(data ?? [], years, keeps, unmapped);
    const pins = pinsLoading
      ? { ...counted, description: 'Loading…' }
      : counted;

    // The halos draw before the selection ring of the Pins layer, so the Pins layer comes first.
    return [
      polityLayer,
      districtLayer(districts),
      areaLayer,
      pins,
      halosLayer(pins.single),
    ];
  }, [data, districts, keeps, pinsLoading, unmapped, years]);

/**
 * The filters, the layers they draw and the `filters` prop of the shell. The filters live in state,
 * so a reload turns each chip on (MAP-10 can add the URL later). A filter that hides the open Pin
 * closes its popup.
 * The keeper finds the Persons that the tokens and the branch keep once for each filter change, so
 * a filter change sends no request (NFR-01).
 */
const useFilteredPins = (
  data: MapPin[] | undefined,
  years: number,
  open: MapPin | undefined,
  close: () => void,
  {
    districts,
    links,
    people,
    pinsLoading,
  }: {
    /** The days of the districts, for the count of the "Districts" row. */
    districts: Validity[];
    links: ReturnType<typeof useLinksLoad>;
    people: ReturnType<typeof usePeopleLoad>;
    /** True until the first load of the Pins ends: the "Pins" row then reads "Loading…". */
    pinsLoading: boolean;
  }
) => {
  const { data: unmapped } = useUnmappedPins();
  const [filters, setFilters] = useState<PinFilters>(NO_FILTERS);
  const context = useMemo(
    () => ({ links: links.links, people: people.people }),
    [links.links, people.people]
  );
  const keeps = useMemo(() => pinKeeper(filters, context), [filters, context]);
  const layers = useLayers(
    districts,
    { data, keeps, pinsLoading, unmapped },
    years
  );
  const nearest = useNearest(data, unmapped, keeps, years);
  const choices = useMemo(() => peopleChoices(people.people), [people.people]);
  const branchChoices = useMemo(
    () => peopleChoices(people.people, 'Choose a person'),
    [people.people]
  );
  const helper = useMemo(
    () => surnameLine(people.people, filters.surnames),
    [people.people, filters.surnames]
  );

  return {
    filters: {
      nearest,
      onChange: (value: PinFilters) => {
        setFilters(value);

        if (open && !pinKeeper(value, context)(open)) close();
      },
      people: {
        branchChoices,
        branchDisabled: !(people.ready && links.ready),
        choices,
        disabled: !people.ready,
        helper,
      },
      value: filters,
    },
    keeps,
    layers,
    unmapped,
  };
};

/** The filters whose change also closes the search message, which the change can make false (D16, D18). */
const closingFilters = <F extends { onChange: (value: PinFilters) => void }>(
  filters: F,
  closeMessage: () => void
): F => ({
  ...filters,
  onChange: value => {
    closeMessage();
    filters.onChange(value);
  },
});

/**
 * The Pin whose popup is open. `openPin` opens a Pin and closes the click popup, which `closeClick`
 * closes.
 */
const useOpenPin = (data: MapPin[] | undefined, closeClick?: () => void) => {
  const [openId, setOpenId] = useState<string>();
  const close = useCallback(() => setOpenId(undefined), []);

  return {
    close,
    open: data?.find(({ id }) => id === openId),
    openId,
    openPin: (id: string) => {
      setOpenId(id);
      closeClick?.();
    },
  };
};

/**
 * The loads that the map waits for. `ready` is for the search: it needs the Pins, the Persons and
 * the Places, each loaded. `toast` is the error toast of the first load that failed.
 */
const useLoads = (pins: ReturnType<typeof usePins>, phone: boolean) => {
  const links = useLinksLoad(phone);
  const people = usePeopleLoad(phone);
  const places = usePlacesLoad(phone);
  const pinsToast = useFailedToast(pins, 'Your pins did not load.', phone);

  return {
    links,
    people,
    places,
    ready:
      people.ready && places.ready && pins.data !== undefined && !pins.isError,
    toast: pinsToast || people.toast || links.toast || places.toast,
  };
};

/**
 * The Person panel with the add-pin flow. A form that the popup opens, not a row, wraps its handler
 * with `forget`, so the focus does not return to a row.
 */
const usePersonForms = (
  add: ReturnType<typeof useAddPin>,
  args: Omit<Parameters<typeof usePersonPanel>[0], 'edit' | 'formOpen'>
) => {
  const person = usePersonPanel({
    ...args,
    edit: add.edit,
    formOpen: add.panel !== undefined,
  });

  return {
    forms: {
      addHere: person.forget(add.addHere),
      edit: person.forget(add.edit),
    },
    person,
  };
};

/** The shell props that the route fills itself. */
type MapWithPinsProps = {
  /** The days of each district (`districtDays`). The "Districts" row counts them on the Map date. */
  districts: Validity[];
} & Omit<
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
  | 'search'
  | 'sheet'
  | 'toast'
>;

/**
 * The add-pin flow and the number of Pins that it saved. The ocean list reads a rise of the number
 * since "Give a place" as a Save, not a Cancel (D14).
 */
const useAddWithSaves = (onSaved: (chain: PolityPart[]) => void) => {
  const [saves, setSaves] = useState(0);
  const markSaved = useCallback(
    (chain: PolityPart[]) => {
      setSaves(count => count + 1);
      onSaved(chain);
    },
    [onSaved]
  );

  return { add: useAddPin(markSaved), saves };
};

/** The loads, the add-pin flow, the open Pin, the filters and the Person panel that the map joins. */
const useMapState = (districts: Validity[]) => {
  const pins = usePins();
  const { data } = pins;
  const phone = usePhone();
  const loads = useLoads(pins, phone);
  const messages = useSearchMessage();
  const { onSaved, saved } = useSaveToast(phone, messages.close);
  const { add, saves } = useAddWithSaves(onSaved);
  const [years, setYears] = useState<EventWindow>(EVENT_WINDOW_YEARS);
  const opened = useOpenPin(data, add.closeClick);
  const { close, open, openPin } = opened;
  const names = usePlaceNames(openPin);
  const filtered = useFilteredPins(data, years, open, close, {
    ...loads,
    districts,
    pinsLoading: data === undefined && !pins.isError,
  });
  const personForms = usePersonForms(add, {
    close,
    keeps: filtered.keeps,
    messages,
    openPin,
    phone,
    years,
  });

  return {
    ...opened,
    ...personForms,
    add,
    data,
    filtered,
    loads,
    messages,
    names,
    phone,
    saved,
    saves,
    setYears,
    years,
  };
};

type MapState = ReturnType<typeof useMapState>;

/** The search of the map: a pick of a Person or a Place. */
const usePersonPick = (state: MapState) =>
  usePersonSearch({
    filters: state.filtered.filters.onChange,
    keeps: state.filtered.keeps,
    messages: state.messages,
    onClose: state.close,
    onOpen: state.openPin,
    onPerson: state.person.show,
    people: state.loads.people.people,
    phone: state.phone,
    pins: state.data,
    places: state.loads.places.places,
    ready: state.loads.ready,
    unmapped: state.filtered.unmapped,
    years: state.years,
  });

/** The ocean list: it opens with the open id `OCEAN_ID` (PIN-10). */
const useOcean = (state: MapState) =>
  useOceanList({
    close: state.close,
    formOpen: state.add.panel !== undefined,
    give: id => state.forms.edit!(id, undefined, true),
    keeps: state.filtered.keeps,
    loading: state.loads.people.loading,
    onPerson: state.person.show,
    open: state.openId === OCEAN_ID,
    openPin: state.openPin,
    people: state.loads.people.people,
    phone: state.phone,
    saves: state.saves,
    unmapped: state.filtered.unmapped,
    years: state.years,
  });

/**
 * The map with its Pins. The Pins load once; a failed load shows an error toast with "Try again".
 * Until the Pins load, the layer holds none and the "Pins" row reads "Loading…". A click on a Pin
 * opens its popup (PIN-02). Nothing saves the Event window, so each load starts at the default
 * (MAP-10 can add the URL later).
 */
export const MapWithPins = ({ districts, ...props }: MapWithPinsProps) => {
  const state = useMapState(districts);
  const {
    add,
    close,
    data,
    filtered,
    forms,
    loads,
    messages,
    names,
    open,
    person,
    saved,
    setYears,
    years,
  } = state;
  const personSearch = usePersonPick(state);
  const ocean = useOcean(state);
  const popup = { onNames: names.onNames, onPerson: person.show, pins: data };

  return (
    <>
      <MapShell
        {...props}
        action={add.action}
        click={add.click}
        eventWindow={{ onChange: setYears, value: years }}
        filters={closingFilters(filtered.filters, messages.close)}
        layers={filtered.layers}
        onClosePin={close}
        onEmptyClick={add.onEmptyClick}
        onOpenPin={ocean.onOpenPin}
        panel={add.panel ?? person.panel}
        pin={
          ocean.pin ??
          (open &&
            pinProp(open, years, close, forms, loads.places.loaded, popup))
        }
        search={personSearch.search}
        sheet={person.sheet}
        toast={saved ?? personSearch.toast ?? loads.toast}
      />
      {names.dialog}
    </>
  );
};
