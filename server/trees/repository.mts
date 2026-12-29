import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { SpannedPin } from '#ks/lib/domain/pins/types.ts';
import type { NamedPlace } from '#ks/lib/domain/places/types.ts';
import type {
  Refusal,
  Relationship,
  RelationshipInput,
} from '#ks/lib/domain/relationships/types.ts';
import type { Result } from '#ks/lib/domain/result/types.ts';
import type {
  TreeScope,
  TreeStore,
  Viewer,
} from '#ks/lib/domain/trees/types.ts';
import type {
  PersonGroup,
  PinGroup,
  PlaceGroup,
  RelationshipGroup,
  ToView,
  TreeDeps,
  TreeRepository,
} from '#ks/server/trees/types.ts';

import { parseTreeId } from '#ks/lib/domain/ids/ids.mts';
import { dayOf } from '#ks/lib/domain/map/map-date.mts';
import { checkRelationship } from '#ks/lib/domain/relationships/rules.mts';
import { MAX_RELATIONSHIPS } from '#ks/lib/domain/relationships/schemas.mts';
import { err, ok } from '#ks/lib/domain/result/result.mts';
import { sessionOf } from '#ks/server/auth/sessions.mts';
import { savedOrNotFound } from '#ks/server/trees/saved.mts';
import {
  personView,
  pinView,
  placeNamesView,
  placeView,
  relationshipView,
  treeView,
} from '#ks/server/trees/views.mts';

/** One Tree, opened for one Viewer. The Tree id comes from the opened Tree, never from the client. */
type Opened = { scope: TreeScope; store: TreeStore; viewer: Viewer };

/** Runs the reads and writes of one kind, and gives each row as `view` shows it to the Viewer. */
const seenAs = <Row, View>(
  { scope, viewer }: Opened,
  view: ToView<Row, View>
) => ({
  all: async (read: Promise<Row[]>) =>
    (await read).map(row => view(viewer, row)),
  one: async (read: Promise<Row | undefined>) => {
    const row = await read;

    return row === undefined ? undefined : view(viewer, row);
  },
  /** The list and the pages of the kind. */
  reads: <Id,>(
    list: (scope: TreeScope) => Promise<Row[]>,
    page: (input: { after?: Id } & TreeScope) => Promise<Row[]>
  ) => ({
    list: async () => (await list(scope)).map(row => view(viewer, row)),
    page: async (after?: Id) =>
      (await page({ ...scope, after })).map(row => view(viewer, row)),
  }),
  /** The view of the saved row, or the error of the write. */
  saved: async <Refused,>(
    write: Promise<Result<Row, Refused>>
  ): Promise<Result<View, Refused>> => {
    const saved = await write;

    return saved.ok ? ok(view(viewer, saved.value)) : saved;
  },
});

const placeGroup = (opened: Opened): PlaceGroup => {
  const { scope, store } = opened;
  const rows = seenAs(opened, placeView);
  const names = seenAs(opened, placeNamesView);
  const nameReads = names.reads(store.listPlaceNames, store.pagePlaceNames);
  const named = seenAs(opened, (viewer, row: NamedPlace) => ({
    ...placeView(viewer, row),
    names: placeNamesView(viewer, {
      names: row.names,
      placeId: row.id,
      version: row.version,
    }).names,
  }));

  return {
    ...rows.reads(store.listPlaces, store.pagePlaces),
    create: place => rows.saved(store.addPlace({ ...scope, place })),
    get: placeId => rows.one(store.findPlace({ ...scope, placeId })),
    getNames: placeId => names.one(store.findPlaceNames({ ...scope, placeId })),
    listNames: nameReads.list,
    pageNames: nameReads.page,
    saveNames: (input, version) =>
      named.saved(store.replacePlaceNames({ ...scope, ...input, version })),
    update: (place, version) =>
      rows.saved(store.updatePlace({ ...scope, place, version })),
  };
};

const pinGroup = (opened: Opened): PinGroup => {
  const { scope, store } = opened;
  const rows = seenAs(opened, pinView);
  const spanned = seenAs(opened, (viewer, row: SpannedPin) => ({
    ...pinView(viewer, row),
    span: row.span,
  }));

  return {
    ...spanned.reads(store.listPins, store.pagePins),
    create: (pin, name) => rows.saved(store.addPin({ ...scope, name, pin })),
    createAt: (pin, place, name) =>
      rows.saved(store.addPinAt({ ...scope, name, pin, place })),
    get: pinId => rows.one(store.findPin({ ...scope, pinId })),
    listOf: personId =>
      spanned.all(store.listPersonPins({ ...scope, personId })),
    listOn: day => rows.all(store.listPinsOn({ ...scope, day })),
    update: (pin, version, name) =>
      rows.saved(store.updatePin({ ...scope, name, pin, version })),
    updateAt: (pin, place, version, name) =>
      rows.saved(store.updatePinAt({ ...scope, name, pin, place, version })),
  };
};

const personGroup = (opened: Opened, today: Day): PersonGroup => {
  const { scope, store } = opened;
  const rows = seenAs(opened, personView(today));

  return {
    ...rows.reads(store.listPersons, store.pagePersons),
    create: person =>
      rows.saved(store.addPerson({ ...scope, person }).then(savedOrNotFound)),
    get: personId => rows.one(store.findPerson({ ...scope, personId })),
    update: (person, version) =>
      rows.saved(store.updatePerson({ ...scope, person, version })),
  };
};

/**
 * Runs the rules on the Tree's Relationships. A list at the cap may be cut short, and the rules
 * would then pass what they should refuse, so a full list refuses the write.
 */
const checkAgainstTree = async (
  store: TreeStore,
  scope: TreeScope,
  relationship: RelationshipInput
): Promise<Result<RelationshipInput, 'tree-full' | Refusal>> => {
  const others = await store.listRelationships(scope);

  return others.length >= MAX_RELATIONSHIPS
    ? err('tree-full')
    : checkRelationship(relationship, others);
};

const relationshipGroup = (opened: Opened): RelationshipGroup => {
  const { scope, store } = opened;
  const rows = seenAs(opened, relationshipView);
  /** Runs `write` if the rules pass. */
  const checkedWrite = async <Refused,>(
    relationship: RelationshipInput,
    write: () => Promise<Result<Relationship, Refused>>
  ) => {
    const checked = await checkAgainstTree(store, scope, relationship);

    return checked.ok ? rows.saved(write()) : checked;
  };

  return {
    ...rows.reads(store.listRelationships, store.pageRelationships),
    create: relationship =>
      checkedWrite(relationship, () =>
        store.addRelationship({ ...scope, relationship })
      ),
    get: relationshipId =>
      rows.one(store.findRelationship({ ...scope, relationshipId })),
    update: (relationship, version) =>
      checkedWrite(relationship, () =>
        store.updateRelationship({ ...scope, relationship, version })
      ),
  };
};

/** The Viewer's Tree row: the one that `treeId` names, or with no `treeId` the first one. */
const treeRowOf = async (
  store: TreeDeps['store'],
  viewer: Viewer,
  treeId: string | undefined
) => {
  if (treeId === undefined) return (await store.findTrees(viewer.accountId))[0];

  const parsed = parseTreeId(treeId);

  return parsed === undefined
    ? undefined
    : store.findTree({ accountId: viewer.accountId, treeId: parsed });
};

/**
 * The only way to reach a Tree's data. It resumes the session from the token itself, so nothing
 * can hand it a forged Viewer. With no `treeId` it opens the Account's Tree (v1 makes one per
 * Account). No, a forged or an expired token, a malformed id (Postgres would throw), a missing Tree
 * and another Account's Tree all give the same `not-found`.
 */
export const openTree = async (
  { now = () => new Date(), sessions, store }: TreeDeps,
  token: string | undefined,
  treeId?: string
): Promise<Result<TreeRepository, 'not-found'>> => {
  const session = await sessionOf(sessions, now, token);

  if (session === undefined) {
    return err('not-found');
  }

  const viewer: Viewer = { accountId: session.accountId };
  const row = await treeRowOf(store, viewer, treeId);

  if (row === undefined) {
    return err('not-found');
  }

  const opened: Opened = {
    scope: { accountId: viewer.accountId, treeId: row.id },
    store,
    viewer,
  };

  return ok({
    persons: personGroup(opened, dayOf(now())),
    pins: pinGroup(opened),
    places: placeGroup(opened),
    relationships: relationshipGroup(opened),
    tree: treeView(viewer, row),
    viewer,
  });
};
