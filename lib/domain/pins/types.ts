import type { z } from 'zod';

import type { PolityPart } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { FuzzyDate, FuzzyDateError } from '@ks/lib/domain/dates/types.ts';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type { BRANCHES } from '@ks/lib/domain/pins/filters.mts';
import type { pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';
import type {
  Place,
  PlaceInput,
  PlaceName,
} from '@ks/lib/domain/places/types.ts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

/** The direction of the Branch filter. */
export type Branch = (typeof BRANCHES)[number];

/** A row of `ChainRows`. `days` is there only if the chain changes. `type` is the data type with a capital first letter, such as "Province". */
export type ChainRow = {
  contested?: true;
  days?: string;
  name: string;
  type?: string;
};

/**
 * What `checkPin` returns: the Pin, its new Place for a new point, and the `name` that the form
 * gives its Place.
 */
export type CheckedPin = { name?: string; pin: PinInput; place?: PlaceInput };

/**
 * What `checkPinUpdate` returns: the Pin without a Place id, the `name` for its Place, the new
 * Place for a new point, the id of an existing Place, `none` if the update removes the Place, and
 * the `version` that the client read.
 */
export type CheckedPinUpdate = {
  name?: string;
  none?: true;
  pin: Omit<PinInput, 'placeId'>;
  place?: PlaceInput;
  placeId?: PinInput['placeId'];
  version: number;
};

/** What `firstPinOf` finds. `none`: the Person has no Pin. `off-map`: the map can show no Pin. `hidden`: the filters hide each Pin that the map can show; the Pin is the first of them. `kept`: the first Pin that the filters keep. `day` is the Map date for the Pin. An Unmapped pin shows in the ocean group. */
export type FirstPin =
  | { day: Day; kind: 'hidden' | 'kept'; pin: MapPin | UnmappedPin }
  | { kind: 'none' }
  | { kind: 'off-map' };

/** The size of the halo of an uncertain Pin: the larger the step, the less sure the date. */
export type HaloStep = 'far' | 'month' | 'near' | 'year';

/** What `inferPlaces` finds: the Pins that have a Place, own or inferred, and the Pins with none (PIN-10). */
export type InferredPins = { placed: PlacedPin[]; unmapped: SpannedPin[] };

/** A `MapPin` of one Person's list, with the name of its Place if it has one, and its chain (PIN-05). */
export type ListedPin = {
  chain: PolityPart[];
  placeName?: string;
} & MapPin;

/**
 * What the map needs of a Pin (NFR-03): the position of its Place, the span of its record, its event type and the
 * parts of its date. `date2` is there only for a Pin with two dates. It holds the id of its
 * Place, so "Add a pin here" can join that Place. It holds the Person id, so the filters can match
 * a Person. It holds no address, source or note. `inferredFrom` is there only for a Pin with no Place
 * of its own: it is the id of the Pin that gave the Place (PIN-10).
 */
export type MapPin = {
  eventType: PinEventType;
  id: Pin['id'];
  inferredFrom?: Pin['id'];
  personId: PinInput['personId'];
  placeId: Place['id'];
  span: Validity;
} & Pick<FuzzyDate, 'date1' | 'date2' | 'qualifier'> &
  Pick<Place, 'latitude' | 'longitude'>;

/** The reason that the map cannot show a Pin (D3, D5). The first that applies wins. */
export type OffMapReason = 'before-map' | 'outside-life' | 'outside-map';

/**
 * What the route of one Person's Pins answers: the Person, their Pins in order (EXP-05) and their
 * Unmapped pins (PIN-10).
 */
export type PersonPins = {
  person: PersonSummary;
  pins: ListedPin[];
  unmapped: UnmappedPin[];
};

/** A saved Pin. `version` starts at 1 and rises by 1 for each update. */
export type Pin = { version: number } & PinInput;

/**
 * What the popup shows of a Pin beyond the Pin of the map (PIN-02), the precision of its Place, and
 * the names of its Place with the `version` that one read gave with them (EXP-04). It holds no date
 * of the Pin.
 */
export type PinDetails = {
  address: PinInput['address'];
  chain: PolityPart[];
  eventType: PinEventType;
  givenNames: string;
  placeNames: PlaceName[];
  placeVersion: Place['version'];
  precision: Place['precision'];
  surname: string;
};

/**
 * What the edit form needs of a Pin (PIN-02): the form fields, the date as text, the point and
 * precision of its Place, and the `version`. It holds no Pin id or Place id.
 */
export type PinEditFields = {
  date: string;
  /** The Pin that gives this Pin its Place (PIN-10), for the hint of the form. */
  inferred?: PinInferred;
  personId: PinInput['personId'];
  version: number;
} & Partial<Pick<Place, 'latitude' | 'longitude' | 'precision'>> &
  Pick<PinInput, 'address' | 'eventType' | 'notes' | 'sources'>;

/** The kind of life event a Pin records. `lib/ui/types.ts` has the same list for the UI, as `EventType`. The names differ because the design system bundle declares both in one file. */
export type PinEventType = PinInput['eventType'];

/** The error kind of each form field that failed. A kind never holds input text. */
export type PinFieldErrors = {
  fields: {
    address?: 'too-long';
    date?: 'required' | FuzzyDateError;
    eventType?: 'required' | 'unknown';
    latitude?: 'not-a-number' | 'out-of-range' | 'required';
    longitude?: 'not-a-number' | 'out-of-range' | 'required';
    name?: 'too-long';
    notes?: 'too-long';
    personId?: 'required';
    place?: 'required';
    precision?: 'unknown';
    sources?: 'too-long';
  };
};

/**
 * The filters of the map's Filters tab. `events` holds the Event types whose chips are on. `person`
 * is a Person id, and the empty string is "Anyone". `surnames` holds the tokens of the Surname field.
 * `branch` is a direction, and the empty string is "Everyone". `branchPerson` is the Person of the
 * branch. Branch is active only when both are set.
 */
export type PinFilters = {
  branch: '' | Branch;
  branchPerson: '' | PinInput['personId'];
  events: PinEventType[];
  person: '' | PinInput['personId'];
  surnames: string[];
};

/**
 * Places whose Pins show as one marker on a day and a zoom (EXP-08). `key` is the first Place key,
 * `middle` the mean of the Pin points (longitude, latitude) and `places` the Place keys. `pins` is in
 * time order. `zoomTo` gives the zoom that a press goes to; with none, the Pins fan out.
 */
export type PinGroup = {
  key: string;
  middle: [number, number];
  pins: ShownPin[];
  places: string[];
  zoomTo?: () => number;
};

/** What `pinGroups` gives: the groups, and the key of each Place that shows one Pin and is far from the rest. */
export type PinGroups = { groups: PinGroup[]; single: string[] };

/**
 * What the hint of the edit form needs of the Pin that gives a Pin its Place: its event type, the
 * parts of its date and the name of the Place on the first order day of the edited Pin. It holds no
 * Pin id or Place id (NFR-10). `placeName` is absent if the Place has no name on that day.
 */
export type PinInferred = {
  eventType: PinEventType;
  placeName?: string;
} & Pick<FuzzyDate, 'date1' | 'date2' | 'qualifier'>;

/** What a client saves for a Pin. */
export type PinInput = z.output<typeof pinInputSchema>;

/**
 * A Pin with its Place. `inferredFrom` is there only if the Place is inferred: it is the id of the
 * Pin that gave it, and `placeId` is the Place of that Pin (PIN-10).
 */
export type PlacedPin = { inferredFrom?: Pin['id'] } & SpannedPin;

/** What `placePinsOf` finds: `shown`, `jump` to the day of the nearest kept Pin, `hidden` by the filters, or `none` the map can show. */
export type PlacePins =
  { day: Day; kind: 'jump' } | { kind: 'hidden' | 'none' | 'shown' };

/** What a save answers: the `MapPin` of the saved Pin and its chain of Polities (PIN-05). A Pin with no Place has no `pin` and an empty chain (PIN-10). */
export type SavedPin = { chain: PolityPart[]; pin?: MapPin };

/** A `MapPin` with the days on which the map shows it (`shownDays`). */
export type ShownPin = { shown: Validity } & MapPin;

/** A Pin with the days of its record: its date clipped by the birth and death of its Person. */
export type SpannedPin = { span: Validity } & Pin;

/** What the Tree read answers: the Pins that have a Place, own or inferred, and the Unmapped pins (PIN-10). */
export type TreePins = { pins: MapPin[]; unmapped: UnmappedPin[] };

/**
 * A Pin of a Person with no Pin that has a Place (PIN-10). It holds the fields of a `MapPin` except
 * the Place and the Pin that gave it, so the filters and the order read it as they read a `MapPin`.
 */
export type UnmappedPin = Omit<
  MapPin,
  'inferredFrom' | 'latitude' | 'longitude' | 'placeId'
>;
