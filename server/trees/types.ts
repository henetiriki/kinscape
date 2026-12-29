import type { SessionStore } from '@ks/lib/domain/auth/types.ts';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type {
  PersonId,
  PinId,
  PlaceId,
  RelationshipId,
} from '@ks/lib/domain/ids/types.ts';
import type { PersonInput, PersonView } from '@ks/lib/domain/persons/types.ts';
import type { Pin, PinInput, SpannedPin } from '@ks/lib/domain/pins/types.ts';
import type {
  NamedPlace,
  Place,
  PlaceInput,
  PlaceNames,
  PlaceNamesInput,
} from '@ks/lib/domain/places/types.ts';
import type {
  Refusal,
  Relationship,
  RelationshipInput,
} from '@ks/lib/domain/relationships/types.ts';
import type { Result } from '@ks/lib/domain/result/types.ts';
import type { Tree, TreeStore, Viewer } from '@ks/lib/domain/trees/types.ts';

/** The Persons of the opened Tree. Each read passes `personView(today)`. */
export type PersonGroup = Reads<PersonId, PersonView> &
  Writes<PersonInput, PersonView>;

/** The Pins of the opened Tree. Each read passes `pinView`. */
export type PinGroup = {
  /**
   * Saves a new Pin; `not-found` if its Person or Place is not in the Tree. A `name` goes to the
   * Place in the same step, if the Place has no names. If it has names, the result is `conflict`.
   */
  create: (
    pin: PinInput,
    name?: string
  ) => Promise<Result<Pin, 'conflict' | 'not-found'>>;
  /**
   * Saves a new Place, with `name` if given, and a Pin at it, or neither; `not-found` if the Person
   * is not in the Tree. A repeat of the same ids returns the Pin saved first.
   */
  createAt: (
    pin: PinInput,
    place: PlaceInput,
    name?: string
  ) => Promise<Result<Pin, 'not-found'>>;
  get: (id: PinId) => Promise<Pin | undefined>;
  /** Each Pin comes with its span (PIN-04). */
  list: () => Promise<SpannedPin[]>;
  /** The Pins of one Person, each with its span, as `listPersonPins` returns them (EXP-05). */
  listOf: (personId: PersonId) => Promise<SpannedPin[]>;
  /** The Pins current on `day`, as `listPinsOn` returns them. */
  listOn: (day: Day) => Promise<Pin[]>;
  /** One page of at most `PAGE_SIZE` Pins, each with its span, after the id `after`. The read has no total cap. */
  page: (after?: PinId) => Promise<SpannedPin[]>;
  /**
   * `version` is the one the client read; a stale one gives `conflict`. A `name` acts as in
   * `create`.
   */
  update: (
    pin: PinInput,
    version: number,
    name?: string
  ) => Promise<Result<Pin, 'conflict' | 'not-found'>>;
  /**
   * Saves a new Place, with `name` if given, and updates the Pin to join it, or neither. `version`
   * is the one the client read; a stale one gives `conflict` and saves no Place.
   */
  updateAt: (
    pin: PinInput,
    place: PlaceInput,
    version: number,
    name?: string
  ) => Promise<Result<Pin, 'conflict' | 'not-found'>>;
};

/** The Places of the opened Tree. Each read passes `placeView`. */
export type PlaceGroup = {
  /** The names of one Place with the `version` that one read gave with them; undefined for a missing Place. */
  getNames: (id: PlaceId) => Promise<PlaceNames | undefined>;
  /** The names of each Place that has one, in the order of `listPlaceNames`. */
  listNames: () => Promise<PlaceNames[]>;
  /** One page of at most `PAGE_SIZE` rows of `PlaceNames`, after the Place id `after`. A Place with no name is no row. */
  pageNames: (after?: PlaceId) => Promise<PlaceNames[]>;
  /**
   * Replaces the names of one Place and raises its `version`. `version` is the one the client read;
   * a stale one gives `conflict`.
   */
  saveNames: (
    input: PlaceNamesInput,
    version: number
  ) => Promise<Result<NamedPlace, 'conflict' | 'not-found'>>;
} & Reads<PlaceId, Place> &
  Writes<PlaceInput, Place>;

/** The Relationships of the opened Tree. Each write runs `checkRelationship` first (PPL-02). */
export type RelationshipGroup = {
  /** Saves a new Relationship; a repeat of an id returns the one saved first. */
  create: (
    relationship: RelationshipInput
  ) => Promise<Result<Relationship, 'not-found' | 'tree-full' | Refusal>>;
  /**
   * `version` is the one the client read. A rule refusal shows before `conflict` or `not-found`.
   * `tree-full`: the Tree holds `MAX_RELATIONSHIPS`, so the rules cannot see every row.
   */
  update: (
    relationship: RelationshipInput,
    version: number
  ) => Promise<
    Result<Relationship, 'conflict' | 'not-found' | 'tree-full' | Refusal>
  >;
} & Reads<RelationshipId, Relationship>;

/** Maps a row to what the Viewer may see: the one place NFR-10 acts. Each group's reads pass through one. */
export type ToView<Row, View> = (viewer: Viewer, row: Row) => View;

/** What `openTree` needs; `appAdapters()` fits. `now` defaults to the clock. */
export type TreeDeps = {
  now?: () => Date;
  sessions: SessionStore;
  store: TreeStore;
};

/**
 * A Tree opened for a Viewer. Entity Specs add a group each, built in `openTree` over the store,
 * so every read passes a `ToView`.
 */
export type TreeRepository = {
  persons: PersonGroup;
  pins: PinGroup;
  places: PlaceGroup;
  relationships: RelationshipGroup;
  tree: Tree;
  viewer: Viewer;
};

/** The reads that each group has. */
type Reads<Id, View> = {
  get: (id: Id) => Promise<undefined | View>;
  list: () => Promise<View[]>;
  /** One page of at most `PAGE_SIZE` rows, after the id `after`. The read has no total cap. */
  page: (after?: Id) => Promise<View[]>;
};

/** The writes of a group with no rule of its own. */
type Writes<Input, View> = {
  /** Saves a new row; a repeat of an id returns the row saved first. */
  create: (input: Input) => Promise<Result<View, 'not-found'>>;
  /** `version` is the one the client read; a stale one gives `conflict`. */
  update: (
    input: Input,
    version: number
  ) => Promise<Result<View, 'conflict' | 'not-found'>>;
};
