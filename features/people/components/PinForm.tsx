'use client';

import type { FormEvent, RefObject } from 'react';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

import type { ClickPoint } from '@ks/app/components/overlays/types';
import type {
  FixedPlace,
  LookUp,
  PinEdit,
  PinMap,
  PinMessages,
} from '@ks/features/people/components/types.ts';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type { PinEditFields } from '@ks/lib/domain/pins/types.ts';
import type {
  NamedPlace,
  Place,
  Suggestion,
} from '@ks/lib/domain/places/types.ts';

import { Button } from '@ks/app/components/actions/Button';
import { TextLink } from '@ks/app/components/actions/TextLink';
import { Alert } from '@ks/app/components/feedback/Alert';
import { LoadingField } from '@ks/app/components/feedback/LoadingField';
import { NoticeCard } from '@ks/app/components/feedback/NoticeCard';
import { CheckboxField } from '@ks/app/components/forms/CheckboxField';
import { SelectField } from '@ks/app/components/forms/SelectField';
import { TextAreaField } from '@ks/app/components/forms/TextAreaField';
import { TextField } from '@ks/app/components/forms/TextField';
import { Surface } from '@ks/app/components/foundation/Surface';
import { Text } from '@ks/app/components/foundation/Text';
import { pointText } from '@ks/app/components/overlays/ClickPopup';
import { AddressLookup } from '@ks/features/people/components/AddressLookup';
import { FuzzyDateField } from '@ks/features/people/components/FuzzyDateField';
import { PersonField } from '@ks/features/people/components/PersonField';
import {
  EVENT_OPTIONS,
  inferredHint,
  pinMessages,
  PRECISION_OPTIONS,
} from '@ks/features/people/components/pin-messages.ts';
import { PlaceField } from '@ks/features/people/components/PlaceField';
import {
  atPinPoint,
  usePlaceName,
} from '@ks/features/people/components/usePlaceName';
import { usePeople } from '@ks/features/people/query';
import { uuidV7 } from '@ks/lib/domain/ids/ids.mts';
import { checkPin, checkPinUpdate } from '@ks/lib/domain/pins/form.mts';
import { parseCoordinates } from '@ks/lib/domain/places/coordinates.mts';

import styles from '@ks/features/people/components/PinForm.module.css';

const DATE_HELPER = 'For example 1850, ABT 1850 or BET 1850 AND 1855.';

/** The loading look of each field, as `pin-edit-loading` draws it: the label and the width of each bar. */
const LOADING_FIELDS = [
  ['Person', ['m']],
  ['Event type', ['s']],
  ['Date', ['s']],
  ['Place name', ['m']],
  ['Coordinates', ['m']],
  ['Address as recorded', ['l']],
  ['Precision', ['xs']],
  ['Sources', ['l', 's']],
  ['Notes', ['l', 's']],
] as const;

/** What the form reads from its fields at Save. */
const readFields = (form: HTMLFormElement) => {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name));

  return {
    address: text('address'),
    coordinates: text('coordinates'),
    date: text('date'),
    eventType: text('eventType'),
    notes: text('notes'),
    precision: text('precision'),
    sources: text('sources'),
  };
};

type PinFormProps = {
  /**
   * Edits a Pin: its id and the query for its fields. The fields show the Pin's values, and a save
   * sends an update with the `version`. The caller gives the form a new `key` for another Pin.
   */
  edit?: PinEdit;
  /**
   * The edit starts from "Give a place" (GEO.11 D8): "Place not known" starts off, so the Place
   * fields show, and the first field takes the focus once the fields load.
   */
  give?: boolean;
  /** The Map date and the Polity on it: the Place name field shows the names and Polities of that day (D4). */
  map: PinMap;
  onCancel: () => void;
  /** Looks up an address (PIN-01). With none, the address field has no Look up. */
  onLookUp?: LookUp;
  onSave: (input: unknown) => Promise<{ ok: boolean }>;
  onSaved: () => void;
  /**
   * An existing Place. Its point and precision are fixed, and a save sends `kind: 'existing'`. The
   * caller gives the form a new `key` for another Place.
   */
  place?: FixedPlace;
  /** A point for the coordinates field. A new point replaces the text of that field only. */
  point?: ClickPoint;
  /** Shows a point on the map after a Look up pick: longitude, then latitude. */
  showPoint?: (position: [number, number]) => void;
};

// Esc closes the panel only when it starts in the panel, or on the page when no control holds the
// focus. The dock date field and the Pin popup own an Esc outside the panel, and the Person list
// prevents the Esc that closes it.
const useEscClose = (
  form: RefObject<HTMLFormElement | null>,
  onCancel: () => void
) => {
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      const { target } = event;

      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        (target === document.body ||
          (target instanceof Node && form.current!.contains(target)))
      ) {
        onCancel();
      }
    };

    document.addEventListener('keydown', close);

    return () => document.removeEventListener('keydown', close);
  }, [form, onCancel]);
};

/** The first field takes the focus once, when `ready` turns true. */
const useFocusFirst = (
  form: RefObject<HTMLFormElement | null>,
  ready: boolean
) => {
  useEffect(() => {
    if (ready) {
      form
        .current!.querySelector<HTMLElement>('input, select, textarea')!
        .focus();
    }
  }, [form, ready]);
};

/** What the check needs to know of the Place: an existing one, or an edit with its `version`. */
type Target = {
  edit?: { id: string; stays: boolean; version: number };
  existing?: Pick<Place, 'id'>;
  /** The name that the text gives the Place, if it names one. */
  name?: string;
  /** The control "Place not known" is on: the Pin has no Place (PIN-10). */
  none?: boolean;
};

/** The `place` of the input: none, an existing Place, "stays", or a new point, each with the `name` if any. */
const placeOf = (
  values: ReturnType<typeof readFields>,
  ids: { place: string },
  { edit, existing, name, none }: Target,
  point?: ReturnType<typeof parseCoordinates>
) => {
  const named = name === undefined ? {} : { name };

  if (none) return { kind: 'none' };

  if (existing) return { id: existing.id, kind: 'existing', ...named };

  if (edit?.stays) return { kind: 'stays', ...named };

  return {
    id: ids.place,
    kind: 'new',
    precision: values.precision,
    ...(point?.ok ? point.value : { latitude: 0, longitude: 0 }),
    ...named,
  };
};

/** The input that the fields make, and the message of each field that fails the check. */
const checkFields = (
  form: HTMLFormElement,
  ids: { pin: string; place: string },
  target: Target,
  person?: PersonSummary
) => {
  const values = readFields(form);
  const { edit, existing, none } = target;
  // A disabled field sends no form value, so an existing Place reads no coordinates. With "Place
  // not known" on, the coordinates field is not there.
  const point =
    existing || edit?.stays || none
      ? undefined
      : parseCoordinates(values.coordinates);
  // A point that does not read still lets the check read the other fields.
  const raw = {
    address: values.address,
    date: values.date,
    eventType: values.eventType,
    id: edit?.id ?? ids.pin,
    notes: values.notes,
    personId: person?.id ?? '',
    place: placeOf(values, ids, target, point),
    sources: values.sources,
    ...(edit && { version: edit.version }),
  };
  const checked = edit ? checkPinUpdate(raw) : checkPin(raw);
  const fields =
    !checked.ok && checked.error !== 'invalid' ? checked.error.fields : {};
  const next = pinMessages(
    fields,
    point && !point.ok ? point.error : undefined,
    values.date
  );

  return { checked, next, raw };
};

// The text of the coordinates field. The state sits here, not in the field, so it outlives the
// loading look. A new `point` sets the text during the render, which keeps the other fields.
const useCoordinates = (point?: ClickPoint) => {
  const [text, setText] = useState(point ? pointText(point) : '');
  const [seen, setSeen] = useState(point);

  if (point !== seen) {
    setSeen(point);

    if (point) setText(pointText(point));
  }

  return { setText, text };
};

/** Whether a query has no answer yet, or loads again after an error. */
const isLoading = (
  query: { isPending: boolean } & Pick<
    PinEdit['query'],
    'isError' | 'isFetching'
  >
) => query.isPending || (query.isError && query.isFetching);

/** Whether a query failed and does not load again. */
const hasFailed = (query: Pick<PinEdit['query'], 'isError' | 'isFetching'>) =>
  query.isError && !query.isFetching;

/** The edit fields of a Pin with a Place: the point and precision are there. */
type PointedFields = PinEditFields &
  Required<Pick<PinEditFields, 'latitude' | 'longitude' | 'precision'>>;

const hasPoint = (fields: PinEditFields): fields is PointedFields =>
  fields.latitude !== undefined &&
  fields.longitude !== undefined &&
  fields.precision !== undefined;

// The state of an edit: the fields of the Pin, and whether the text of the coordinates is still
// the point of its Place. The text counts as unchanged if it equals what `pointText` writes.
// A stored point with more than six decimals then stays at its Place until the user edits the text.
const useEditState = (
  { edit, place, point }: Pick<PinFormProps, 'edit' | 'place' | 'point'>,
  people: { isPending: boolean } & Pick<
    PinEdit['query'],
    'isError' | 'isFetching'
  >
) => {
  const fields = edit?.query.data;
  // Fields with no point read as an add form does: empty Coordinates, and never "stays" (GEO.6 D8).
  const pointed = useMemo(
    () => (fields && hasPoint(fields) ? fields : undefined),
    [fields]
  );
  const editPoint = useMemo(
    () =>
      pointed && { latitude: pointed.latitude, longitude: pointed.longitude },
    [pointed]
  );
  const coordinates = useCoordinates(place ?? point ?? editPoint);
  const parsed = parseCoordinates(coordinates.text);
  const stays =
    pointed !== undefined &&
    (coordinates.text === pointText(pointed) ||
      (parsed.ok &&
        parsed.value.latitude === pointed.latitude &&
        parsed.value.longitude === pointed.longitude));
  const editFailed = edit ? hasFailed(edit.query) : false;

  return {
    coordinates,
    editFailed,
    fields,
    loadFailed: hasFailed(people) || editFailed,
    loading: isLoading(people) || (edit ? isLoading(edit.query) : false),
    pointed,
    stays,
  };
};

// Sends a checked input. `undefined` is an input that the client check refused, which counts as a
// failed save.
const useSend = (
  onSave: PinFormProps['onSave'],
  onSaved: PinFormProps['onSaved']
) => {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const send = async (raw: unknown) => {
    setFailed(false);
    setSaving(true);

    try {
      const result = raw === undefined ? { ok: false } : await onSave(raw);

      if (result.ok) {
        onSaved();

        return;
      }

      setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return { failed, saving, send };
};

/**
 * The Place that a save uses, besides a new point. A fixed Place wins. A pick of another Place is an
 * existing Place. A pick of the Pin's own Place (`own`) leaves it where it is (D9). The Place is
 * the Pin's own only if the stored point of the Pin lies at it: another tab can move the Pin.
 */
const placeTarget = (
  picked: NamedPlace | undefined,
  edit: PinEdit | undefined,
  fixed: FixedPlace | undefined,
  editFields: PointedFields | undefined
) => {
  const own =
    picked !== undefined &&
    picked.id === edit?.placeId &&
    atPinPoint(picked, editFields);

  return { existing: fixed ?? (own ? undefined : picked), own };
};

/**
 * What the Coordinates and Precision fields show. A fixed Place or a pick sets both and disables
 * them. An edit that keeps its point shows the Precision of its Place, disabled. Otherwise the user
 * sets them, and a pick that the user drops restores the values from before it (D2).
 */
const placeView = ({
  editFields,
  picked,
  place,
  stays,
  text,
  userPrecision,
}: {
  editFields?: PointedFields;
  picked?: NamedPlace;
  place?: FixedPlace;
  stays: boolean;
  text: string;
  userPrecision?: string;
}) => {
  const own = place ?? picked;
  const precision = stays
    ? editFields!.precision
    : (userPrecision ?? editFields?.precision ?? 'approximate');

  return {
    coordinates: picked ? pointText(picked) : text,
    fixed: own !== undefined,
    precision: own ? own.precision : precision,
    precisionFixed: own !== undefined || stays,
  };
};

// The Place name, Coordinates and Precision fields: the state of the field, the Place that a save
// uses, and what Coordinates and Precision show.
const usePlaceFields = (
  {
    edit,
    map,
    place,
    point,
  }: Pick<PinFormProps, 'edit' | 'map' | 'place' | 'point'>,
  editState: ReturnType<typeof useEditState>
) => {
  const [userPrecision, setPrecision] = useState<string>();
  const placeName = usePlaceName({
    edit,
    editPoint: editState.pointed,
    fixed: place,
    map,
    point,
    stays: editState.stays,
  });

  return {
    placeName,
    setPrecision,
    target: placeTarget(placeName.picked, edit, place, editState.pointed),
    view: placeView({
      editFields: editState.pointed,
      picked: placeName.picked,
      place,
      stays: editState.stays,
      text: editState.coordinates.text,
      userPrecision,
    }),
  };
};

/**
 * What the address field needs for Look up, or undefined for none. A pick sets Coordinates and
 * Precision, drops a Place name pick and empties that field (D1, D2, GEO.5 D8), and moves the map to
 * the point (D3). In the edit form the new point also ends "stays", so a save gives the Pin a new
 * Place. The pick stays for "Use this name".
 */
const lookUpOf = (
  { onLookUp, place: fixed, showPoint }: PinFormProps,
  coordinates: ReturnType<typeof useCoordinates>,
  place: ReturnType<typeof usePlaceFields>,
  setLookPick: (suggestion: Suggestion) => void
) =>
  onLookUp
    ? {
        disabled: fixed !== undefined,
        onLookUp,
        onPick: (suggestion: Suggestion) => {
          coordinates.setText(pointText(suggestion));
          place.setPrecision(suggestion.precision);
          place.placeName.onType('');
          setLookPick(suggestion);
          showPoint?.([suggestion.longitude, suggestion.latitude]);
        },
      }
    : undefined;

/**
 * The name that "Use this name" offers, or undefined for none. It is the name of the last Look up
 * pick, while that pick's point is in Coordinates, no Place name pick replaced it and the Place name
 * field is empty (GEO.5 D2, D10).
 */
const offeredName = (
  pick: Suggestion | undefined,
  coordinatesText: string,
  placeName: ReturnType<typeof usePlaceName>
) =>
  pick &&
  coordinatesText === pointText(pick) &&
  placeName.picked === undefined &&
  placeName.text.trim() === ''
    ? pick.name
    : undefined;

/** Look up and "Use this name": the address field's props, and the name that the last pick offers. */
const useLookUp = (
  props: PinFormProps,
  coordinates: ReturnType<typeof useCoordinates>,
  place: ReturnType<typeof usePlaceFields>
) => {
  const [lookPick, setLookPick] = useState<Suggestion>();

  return {
    lookUp: lookUpOf(props, coordinates, place, setLookPick),
    offeredName: offeredName(lookPick, place.view.coordinates, place.placeName),
  };
};

/**
 * The control "Place not known" (PIN-10) and the address text. The control is a user choice over a
 * start value: on for edit fields with no point, off otherwise, so it is on when the fields load
 * late. A fixed Place has no control (GEO.8 D5). The address text sits here so it outlives the swap
 * between the Place fields and the plain address field (D2).
 */
const useNotKnown = (
  { give, place }: Pick<PinFormProps, 'give' | 'place'>,
  editState: ReturnType<typeof useEditState>
) => {
  const [choice, setChoice] = useState<boolean>();
  const [typed, setTyped] = useState<string>();
  const start = !give && editState.fields !== undefined && !editState.pointed;
  const available = place === undefined;

  return {
    address: {
      onType: setTyped,
      text: typed ?? editState.fields?.address ?? '',
    },
    available,
    on: available && (choice ?? start),
    setOn: setChoice,
  };
};

/** What the check needs to know of the Place at Save. */
const targetOf = (
  edit: PinEdit | undefined,
  editState: ReturnType<typeof useEditState>,
  place: ReturnType<typeof usePlaceFields>,
  none: boolean
): Target => ({
  edit: edit && {
    id: edit.id,
    stays: editState.stays || place.target.own,
    version: editState.fields!.version,
  },
  existing: place.target.existing,
  name: place.placeName.name,
  none,
});

const usePinForm = (
  props: PinFormProps,
  form: RefObject<HTMLFormElement | null>
) => {
  const { edit, onCancel, onSave, onSaved } = props;
  const titleId = useId();
  const people = usePeople();
  const [ids] = useState(() => ({ pin: uuidV7(), place: uuidV7() }));
  const [picked, setPicked] = useState<{ person?: PersonSummary }>();
  const [messages, setMessages] = useState<PinMessages>({});
  const { failed, saving, send } = useSend(onSave, onSaved);
  const editState = useEditState(props, people);
  const { coordinates, editFailed, loadFailed, loading } = editState;
  const defaultPerson = people.data?.find(
    ({ id }) => id === editState.fields?.personId
  );
  const place = usePlaceFields(props, editState);
  const look = useLookUp(props, coordinates, place);
  const notKnown = useNotKnown(props, editState);

  useEscClose(form, onCancel);
  useFocusFirst(form, Boolean(props.give) && !loading && !loadFailed);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (saving) return;

    const { checked, next, raw } = checkFields(
      event.currentTarget,
      ids,
      targetOf(edit, editState, place, notKnown.on),
      picked ? picked.person : defaultPerson
    );

    setMessages(next);

    if (Object.values(next).some(Boolean)) return;

    await send(checked.ok ? raw : undefined);
  };

  return {
    coordinates,
    defaultPerson,
    editFailed,
    editFields: editState.fields,
    failed,
    loadFailed,
    loading,
    ...look,
    messages,
    notKnown,
    people,
    placeName: place.placeName,
    save,
    saving,
    setPerson: (next?: PersonSummary) => setPicked({ person: next }),
    setPrecision: place.setPrecision,
    titleId,
    view: place.view,
  };
};

type Form = ReturnType<typeof usePinForm>;

const LoadingFields = () =>
  LOADING_FIELDS.map(([label, widths]) => (
    <LoadingField key={label} label={label} widths={widths} />
  ));

// "Try again" asks again for each request that failed.
const LoadFailed = ({
  edit,
  editFailed,
  people,
}: Pick<Form, 'editFailed' | 'people'> & Pick<PinFormProps, 'edit'>) => (
  <>
    {editFailed ? (
      <Alert title="Couldn't load this Pin" tone='error'>
        The details didn&apos;t load.
      </Alert>
    ) : (
      <Alert title="Couldn't load your people" tone='error'>
        The people of your Tree didn&apos;t load.
      </Alert>
    )}
    <div className={styles.retry}>
      <Button
        onClick={() => {
          if (hasFailed(people)) void people.refetch();

          if (edit && hasFailed(edit.query)) void edit.query.refetch();
        }}
        variant='secondary'>
        Try again
      </Button>
    </div>
  </>
);

const PersonChoice = ({
  defaultPerson,
  messages,
  people,
  setPerson,
}: Pick<Form, 'defaultPerson' | 'messages' | 'people' | 'setPerson'>) =>
  people.data!.length === 0 ? (
    <div className={styles.stack}>
      <Text variant='label'>Person</Text>
      <NoticeCard
        actions={[{ href: '/people/new', label: 'Add a person' }]}
        icon='people'
        title='No people yet'>
        Add a person before you add a pin.
      </NoticeCard>
      {messages.personId && (
        <Text as='p' role='alert' tone='error' variant='small'>
          {messages.personId}
        </Text>
      )}
    </div>
  ) : (
    <PersonField
      defaultPerson={defaultPerson}
      error={messages.personId}
      onChange={setPerson}
      people={people.data!}
    />
  );

const EventFields = ({
  editFields,
  messages,
}: Pick<Form, 'editFields' | 'messages'>) => (
  <>
    <SelectField
      aria-required='true'
      defaultValue={editFields?.eventType ?? ''}
      error={messages.eventType}
      label='Event type'
      name='eventType'
      options={EVENT_OPTIONS}
    />
    <FuzzyDateField
      aria-required='true'
      defaultValue={editFields?.date}
      error={messages.date}
      helper={DATE_HELPER}
      label='Date'
      name='date'
    />
  </>
);

/**
 * The "Place name" field (EXP-04). A fixed Place shows its name on the Map date as text, or an
 * editable field with no list if it has no name: the text names it. Any other form lists the named
 * Places of the Tree.
 */
const PlaceName = ({
  error,
  map,
  offeredName,
  place,
  placeName,
}: { error?: string } & Pick<Form, 'offeredName' | 'placeName'> &
  Pick<PinFormProps, 'map' | 'place'>) => {
  if (place === undefined) {
    return (
      <div className={styles.stack}>
        <PlaceField
          day={map.mapDay}
          disabled={placeName.loading}
          error={error}
          helper={placeName.helper}
          onPick={placeName.onPick}
          onType={placeName.onType}
          places={placeName.places}
          polity={map.polity}
          text={placeName.text}
        />
        {offeredName !== undefined && (
          <div>
            <TextLink onClick={() => placeName.onType(offeredName)}>
              Use this name
            </TextLink>
          </div>
        )}
      </div>
    );
  }

  return placeName.fixedName ? (
    <div className={styles.stack}>
      <Text variant='label'>Place name</Text>
      <Text as='p' variant='body'>
        {placeName.fixedName}
      </Text>
    </div>
  ) : (
    // While the Places load, and after a failed load, a named Place looks unnamed: the field is
    // disabled then (D6).
    <TextField
      autoComplete='off'
      disabled={placeName.loading}
      error={error}
      helper={placeName.helper}
      label='Place name'
      onChange={event => placeName.onType(event.target.value)}
      spellCheck={false}
      value={placeName.text}
    />
  );
};

/** The plain "Address as recorded" field, which an add form with no Look up shows too. */
const AddressField = ({
  address,
  messages,
}: { address: Form['notKnown']['address'] } & Pick<Form, 'messages'>) => (
  <TextField
    defaultValue={address.text}
    error={messages.address}
    label='Address as recorded'
    name='address'
    onChange={event => address.onType(event.target.value)}
  />
);

/** The "Place not known" control (PIN-10). Its description names the Pin that gives the Place. */
const NotKnown = ({
  editFields,
  notKnown,
}: Pick<Form, 'editFields' | 'notKnown'>) => (
  <CheckboxField
    checked={notKnown.on}
    description={editFields?.inferred && inferredHint(editFields.inferred)}
    label='Place not known'
    onChange={event => notKnown.setOn(event.target.checked)}
    size='m'
  />
);

const PlaceFields = ({
  address,
  coordinates,
  lookUp,
  messages,
  setPrecision,
  view,
}: {
  address: Form['notKnown']['address'];
} & Pick<
  Form,
  'coordinates' | 'lookUp' | 'messages' | 'setPrecision' | 'view'
>) => (
  <>
    <TextField
      aria-required='true'
      autoComplete='off'
      disabled={view.fixed}
      error={messages.coordinates}
      helper={
        view.fixed
          ? 'This Place is fixed. You cannot change its point.'
          : 'In decimal degrees, such as -33.93, 18.42.'
      }
      label='Coordinates'
      name='coordinates'
      onChange={event => coordinates.setText(event.target.value)}
      spellCheck={false}
      value={view.coordinates}
    />
    {lookUp ? (
      <AddressLookup
        defaultValue={address.text}
        disabled={lookUp.disabled}
        error={messages.address}
        onLookUp={lookUp.onLookUp}
        onPick={lookUp.onPick}
        onType={address.onType}
      />
    ) : (
      <AddressField address={address} messages={messages} />
    )}
    <div className={styles.stack}>
      <SelectField
        disabled={view.precisionFixed}
        error={messages.precision}
        label='Precision'
        name='precision'
        onChange={event => setPrecision(event.target.value)}
        options={PRECISION_OPTIONS}
        value={view.precision}
      />
      {view.precisionFixed && (
        <Text variant='small'>This is the precision of the Place.</Text>
      )}
    </div>
  </>
);

const NoteFields = ({
  editFields,
  messages,
}: Pick<Form, 'editFields' | 'messages'>) => (
  <>
    <TextAreaField
      defaultValue={editFields?.sources}
      error={messages.sources}
      label='Sources'
      name='sources'
      rows={2}
    />
    <TextAreaField
      defaultValue={editFields?.notes}
      error={messages.notes}
      label='Notes'
      name='notes'
      rows={2}
    />
  </>
);

const Fields = ({
  f,
  map,
  place,
}: { f: Form } & Pick<PinFormProps, 'map' | 'place'>) => (
  <>
    {f.failed && (
      <Alert title="Couldn't save the pin" tone='error'>
        Your values are still here. Try again.
      </Alert>
    )}
    <PersonChoice
      defaultPerson={f.defaultPerson}
      messages={f.messages}
      people={f.people}
      setPerson={f.setPerson}
    />
    <EventFields editFields={f.editFields} messages={f.messages} />
    {!f.notKnown.on && (
      <PlaceName
        error={f.messages.name}
        map={map}
        offeredName={f.offeredName}
        place={place}
        placeName={f.placeName}
      />
    )}
    {f.notKnown.available && (
      <NotKnown editFields={f.editFields} notKnown={f.notKnown} />
    )}
    {f.notKnown.on ? (
      <AddressField address={f.notKnown.address} messages={f.messages} />
    ) : (
      <PlaceFields
        address={f.notKnown.address}
        coordinates={f.coordinates}
        lookUp={f.lookUp}
        messages={f.messages}
        setPrecision={f.setPrecision}
        view={f.view}
      />
    )}
    <NoteFields editFields={f.editFields} messages={f.messages} />
  </>
);

/** The body of the panel: the loading fields, the load failure or the fields. */
const Body = ({
  edit,
  f,
  map,
  place,
}: { f: Form } & Pick<PinFormProps, 'edit' | 'map' | 'place'>) => {
  if (f.loading) return <LoadingFields />;
  if (f.loadFailed) {
    return (
      <LoadFailed edit={edit} editFailed={f.editFailed} people={f.people} />
    );
  }

  return <Fields f={f} map={map} place={place} />;
};

/**
 * The panel that adds a Pin at a new point (PIN-01, PIN-02). It asks for the Persons when it
 * mounts, so a closed panel sends no request. `onSave` gets the input that `checkPin` accepted on
 * the client and says whether the server saved it; `onSaved` runs after a save. The fields stay
 * mounted through a failed save, so they keep their values, and a retry sends the same ids.
 */
export const PinForm = (props: PinFormProps) => {
  const form = useRef<HTMLFormElement>(null);
  const f = usePinForm(props, form);

  return (
    <Surface className={styles.panel} level='raised'>
      <form
        aria-busy={f.saving || f.loading || undefined}
        aria-labelledby={f.titleId}
        className={styles.form}
        noValidate
        onSubmit={event => void f.save(event)}
        ref={form}>
        <div className={styles.head}>
          <Text as='h2' id={f.titleId} variant='h2'>
            {props.edit ? 'Edit a pin' : 'Add a pin'}
          </Text>
        </div>
        <div className={styles.body}>
          <Body edit={props.edit} f={f} map={props.map} place={props.place} />
        </div>
        <div className={styles.actions}>
          {!f.loadFailed && (
            <Button
              busy={f.saving ? 'Saving…' : undefined}
              disabled={f.loading}
              type='submit'
              variant='primary'>
              Save
            </Button>
          )}
          <Button onClick={props.onCancel} variant='secondary'>
            Cancel
          </Button>
        </div>
      </form>
    </Surface>
  );
};
