import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { TreeId } from '#ks/lib/domain/ids/types.ts';
import type {
  Refusal,
  RelationshipInput,
} from '#ks/lib/domain/relationships/types.ts';
import type { Result } from '#ks/lib/domain/result/types.ts';
import type { TreeStore, Viewer } from '#ks/lib/domain/trees/types.ts';
import type {
  PersonGroup,
  PinGroup,
  PlaceGroup,
  RelationshipGroup,
  TreeDeps,
  TreeRepository,
} from '#ks/server/trees/types.ts';

import { parseTreeId } from '#ks/lib/domain/ids/ids.mts';
import { dayOf } from '#ks/lib/domain/map/map-date.mts';
import { checkRelationship } from '#ks/lib/domain/relationships/rules.mts';
import { MAX_RELATIONSHIPS } from '#ks/lib/domain/relationships/schemas.mts';
import { err, ok } from '#ks/lib/domain/result/result.mts';
import { sessionOf } from '#ks/server/auth/sessions.mts';
import {
  personView,
  pinView,
  placeNamesView,
  placeView,
  relationshipView,
  treeView,
} from '#ks/server/trees/views.mts';

/** The Persons of one Tree, for one Viewer. The Tree id comes from the opened Tree, never from the client. */
const personGroup = (
  store: TreeStore,
  viewer: Viewer,
  treeId: TreeId,
  today: Day
): PersonGroup => {
  const scope = { accountId: viewer.accountId, treeId };
  const view = personView(today);

  return {
    create: async person => {
      const saved = await store.addPerson({ ...scope, person });

      return saved === undefined ? err('not-found') : ok(view(viewer, saved));
    },
    get: async personId => {
      const row = await store.findPerson({ ...scope, personId });

      return row === undefined ? undefined : view(viewer, row);
    },
    list: async () =>
      (await store.listPersons(scope)).map(row => view(viewer, row)),
    page: async after =>
      (await store.pagePersons({ ...scope, after })).map(row =>
        view(viewer, row)
      ),
    update: async (person, version) => {
      const saved = await store.updatePerson({ ...scope, person, version });

      return saved.ok ? ok(view(viewer, saved.value)) : saved;
    },
  };
};

/** The Places of one Tree, for one Viewer. */
const placeGroup = (
  store: TreeStore,
  viewer: Viewer,
  treeId: TreeId
): PlaceGroup => {
  const scope = { accountId: viewer.accountId, treeId };

  return {
    create: async place => {
      const saved = await store.addPlace({ ...scope, place });

      return saved.ok ? ok(placeView(viewer, saved.value)) : saved;
    },
    get: async placeId => {
      const row = await store.findPlace({ ...scope, placeId });

      return row === undefined ? undefined : placeView(viewer, row);
    },
    getNames: async placeId => {
      const row = await store.findPlaceNames({ ...scope, placeId });

      return row === undefined ? undefined : placeNamesView(viewer, row);
    },
    list: async () =>
      (await store.listPlaces(scope)).map(row => placeView(viewer, row)),
    listNames: async () =>
      (await store.listPlaceNames(scope)).map(row =>
        placeNamesView(viewer, row)
      ),
    page: async after =>
      (await store.pagePlaces({ ...scope, after })).map(row =>
        placeView(viewer, row)
      ),
    pageNames: async after =>
      (await store.pagePlaceNames({ ...scope, after })).map(row =>
        placeNamesView(viewer, row)
      ),
    saveNames: async (input, version) => {
      const saved = await store.replacePlaceNames({
        ...scope,
        ...input,
        version,
      });

      return saved.ok
        ? ok({
            ...placeView(viewer, saved.value),
            names: placeNamesView(viewer, {
              names: saved.value.names,
              placeId: saved.value.id,
              version: saved.value.version,
            }).names,
          })
        : saved;
    },
    update: async (place, version) => {
      const saved = await store.updatePlace({ ...scope, place, version });

      return saved.ok ? ok(placeView(viewer, saved.value)) : saved;
    },
  };
};

/** The Pins of one Tree, for one Viewer. */
const pinGroup = (
  store: TreeStore,
  viewer: Viewer,
  treeId: TreeId
): PinGroup => {
  const scope = { accountId: viewer.accountId, treeId };

  return {
    create: async (pin, name) => {
      const saved = await store.addPin({ ...scope, name, pin });

      return saved.ok ? ok(pinView(viewer, saved.value)) : saved;
    },
    createAt: async (pin, place, name) => {
      const saved = await store.addPinAt({ ...scope, name, pin, place });

      return saved.ok ? ok(pinView(viewer, saved.value)) : saved;
    },
    get: async pinId => {
      const row = await store.findPin({ ...scope, pinId });

      return row === undefined ? undefined : pinView(viewer, row);
    },
    list: async () =>
      (await store.listPins(scope)).map(row => ({
        ...pinView(viewer, row),
        span: row.span,
      })),
    listOf: async personId =>
      (await store.listPersonPins({ ...scope, personId })).map(row => ({
        ...pinView(viewer, row),
        span: row.span,
      })),
    listOn: async day =>
      (await store.listPinsOn({ ...scope, day })).map(row =>
        pinView(viewer, row)
      ),
    page: async after =>
      (await store.pagePins({ ...scope, after })).map(row => ({
        ...pinView(viewer, row),
        span: row.span,
      })),
    update: async (pin, version, name) => {
      const saved = await store.updatePin({ ...scope, name, pin, version });

      return saved.ok ? ok(pinView(viewer, saved.value)) : saved;
    },
    updateAt: async (pin, place, version, name) => {
      const saved = await store.updatePinAt({
        ...scope,
        name,
        pin,
        place,
        version,
      });

      return saved.ok ? ok(pinView(viewer, saved.value)) : saved;
    },
  };
};

/**
 * Runs the rules on the Tree's Relationships. A list at the cap may be cut short, and the rules
 * would then pass what they should refuse, so a full list refuses the write.
 */
const checkAgainstTree = async (
  store: TreeStore,
  scope: { accountId: Viewer['accountId']; treeId: TreeId },
  relationship: RelationshipInput
): Promise<Result<RelationshipInput, 'tree-full' | Refusal>> => {
  const others = await store.listRelationships(scope);

  return others.length >= MAX_RELATIONSHIPS
    ? err('tree-full')
    : checkRelationship(relationship, others);
};

/** The Relationships of one Tree, for one Viewer. */
const relationshipGroup = (
  store: TreeStore,
  viewer: Viewer,
  treeId: TreeId
): RelationshipGroup => {
  const scope = { accountId: viewer.accountId, treeId };

  return {
    create: async relationship => {
      const checked = await checkAgainstTree(store, scope, relationship);

      if (!checked.ok) {
        return checked;
      }

      const saved = await store.addRelationship({ ...scope, relationship });

      return saved.ok ? ok(relationshipView(viewer, saved.value)) : saved;
    },
    get: async relationshipId => {
      const row = await store.findRelationship({ ...scope, relationshipId });

      return row === undefined ? undefined : relationshipView(viewer, row);
    },
    list: async () =>
      (await store.listRelationships(scope)).map(row =>
        relationshipView(viewer, row)
      ),
    page: async after =>
      (await store.pageRelationships({ ...scope, after })).map(row =>
        relationshipView(viewer, row)
      ),
    update: async (relationship, version) => {
      const checked = await checkAgainstTree(store, scope, relationship);

      if (!checked.ok) {
        return checked;
      }

      const saved = await store.updateRelationship({
        ...scope,
        relationship,
        version,
      });

      return saved.ok ? ok(relationshipView(viewer, saved.value)) : saved;
    },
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

  return row === undefined
    ? err('not-found')
    : ok({
        persons: personGroup(store, viewer, row.id, dayOf(now())),
        pins: pinGroup(store, viewer, row.id),
        places: placeGroup(store, viewer, row.id),
        relationships: relationshipGroup(store, viewer, row.id),
        tree: treeView(viewer, row),
        viewer,
      });
};
