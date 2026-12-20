import { randomUUID } from 'node:crypto';

import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type {
  AccountId,
  PersonId,
  PinId,
  PlaceId,
  RelationshipId,
  TreeId,
} from '#ks/lib/domain/ids/types.ts';
import type { Person } from '#ks/lib/domain/persons/types.ts';
import type { Pin, PinInput } from '#ks/lib/domain/pins/types.ts';
import type {
  Place,
  PlaceInput,
  PlaceName,
  PlaceNames,
} from '#ks/lib/domain/places/types.ts';
import type {
  Relationship,
  RelationshipInput,
} from '#ks/lib/domain/relationships/types.ts';
import type { Result } from '#ks/lib/domain/result/types.ts';
import type {
  SeedAccount,
  Tree,
  TreeScope,
  TreeStore,
} from '#ks/lib/domain/trees/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import {
  parseAccountId,
  parsePersonId,
  parsePinId,
  parsePlaceId,
  parseRelationshipId,
  parseTreeId,
} from '#ks/lib/domain/ids/ids.mts';
import { MAX_LISTED } from '#ks/lib/domain/persons/schemas.mts';
import { MAX_PINS } from '#ks/lib/domain/pins/schemas.mts';
import { spanOf } from '#ks/lib/domain/pins/span.mts';
import { MAX_PLACES } from '#ks/lib/domain/places/schemas.mts';
import { endsOf } from '#ks/lib/domain/relationships/rules.mts';
import { MAX_RELATIONSHIPS } from '#ks/lib/domain/relationships/schemas.mts';
import { err, ok } from '#ks/lib/domain/result/result.mts';
import { PAGE_SIZE } from '#ks/lib/domain/trees/page.mts';
import { isCurrentOn } from '#ks/lib/domain/validity/validity.mts';
import { savedOrNotFound } from '#ks/server/trees/saved.mts';

/** The rows of the store, and the Trees whose writes or list reads the test changes. */
type Memory = {
  accounts: Map<string, AccountId>;
  failing: TreeId[];
  links: Map<AccountId, Set<TreeId>>;
  persons: Map<TreeId, Map<PersonId, Person>>;
  pins: Map<TreeId, Map<PinId, Pin>>;
  placeNames: Map<TreeId, Map<PlaceId, PlaceName[]>>;
  places: Map<TreeId, Map<PlaceId, Place>>;
  readOnly: TreeId[];
  relationships: Map<TreeId, Map<RelationshipId, Relationship>>;
  trees: Map<TreeId, Tree>;
};

/** Code-point order: the byte order of UTF-8, as `collate "C"` gives in Postgres. */
const compare = (x: string, y: string): number =>
  Buffer.compare(Buffer.from(x), Buffer.from(y));

const identityOf = (issuer: string, subject: string) =>
  JSON.stringify([issuer, subject]);

/** The rows of `seed`: its Accounts, their Trees, and the People and Relationships at version 1. */
const seeded = (
  seed: SeedAccount[],
  readOnly: TreeId[],
  failing: TreeId[]
): Memory => {
  const memory: Memory = {
    accounts: new Map(),
    failing,
    links: new Map(),
    persons: new Map(),
    pins: new Map(),
    placeNames: new Map(),
    places: new Map(),
    readOnly,
    relationships: new Map(),
    trees: new Map(),
  };

  for (const { id, issuer, subject, trees: owned } of seed) {
    memory.accounts.set(identityOf(issuer, subject), id);
    memory.links.set(id, new Set(owned.map(tree => tree.id)));

    for (const tree of owned) {
      memory.trees.set(tree.id, { id: tree.id, name: tree.name });
      memory.persons.set(
        tree.id,
        new Map(
          (tree.persons ?? []).map(person => [
            person.id,
            { ...structuredClone(person), version: 1 },
          ])
        )
      );
      memory.relationships.set(
        tree.id,
        new Map(
          (tree.relationships ?? []).map(relationship => [
            relationship.id,
            { ...structuredClone(relationship), version: 1 },
          ])
        )
      );
    }
  }

  return memory;
};

/** The Persons of a Tree the Account may access; undefined otherwise. */
const personsOf = (
  { links, persons, trees }: Memory,
  { accountId, treeId }: TreeScope
) =>
  links.get(accountId)?.has(treeId) && trees.has(treeId)
    ? (persons.get(treeId) ?? persons.set(treeId, new Map()).get(treeId)!)
    : undefined;

const frozen = ({ readOnly }: Memory, { treeId }: TreeScope) =>
  readOnly.includes(treeId);

/**
 * The rows, or a throw for a Tree in `failing` that the Account may access. The message names no
 * Person.
 */
const failIfListed = <Row,>(
  memory: Memory,
  scope: TreeScope,
  rows: Row[]
): Row[] => {
  if (
    memory.failing.includes(scope.treeId) &&
    personsOf(memory, scope) !== undefined
  ) {
    throw new Error('The fixture Tree failed to load.');
  }

  return rows;
};

/** The rows of a Tree in `table` if the Account may access the Tree; undefined otherwise. */
const rowsOf = <Id, Row>(
  memory: Memory,
  table: Map<TreeId, Map<Id, Row>>,
  scope: TreeScope
) =>
  personsOf(memory, scope) === undefined
    ? undefined
    : (table.get(scope.treeId) ??
      table.set(scope.treeId, new Map()).get(scope.treeId)!);

const relationshipsOf = (memory: Memory, scope: TreeScope) =>
  rowsOf(memory, memory.relationships, scope);

const placesOf = (memory: Memory, scope: TreeScope) =>
  rowsOf(memory, memory.places, scope);

const pinsOf = (memory: Memory, scope: TreeScope) =>
  rowsOf(memory, memory.pins, scope);

const placeNamesOf = (memory: Memory, scope: TreeScope) =>
  rowsOf(memory, memory.placeNames, scope);

/** -1, 0 or 1. Two infinities of one sign are equal, which a subtraction would make NaN. */
const order = (x: number, y: number): number => {
  if (x === y) {
    return 0;
  }

  return x < y ? -1 : 1;
};

/** The order of D8: From day (no From first), then name in code-point order, then To day (no To last). */
const byFromNameTo = (x: PlaceName, y: PlaceName): number =>
  order(
    x.from?.validFrom ?? Number.NEGATIVE_INFINITY,
    y.from?.validFrom ?? Number.NEGATIVE_INFINITY
  ) ||
  compare(x.name, y.name) ||
  order(
    x.to?.validTo ?? Number.POSITIVE_INFINITY,
    y.to?.validTo ?? Number.POSITIVE_INFINITY
  );

/** The Pin with its span from the Person as saved now (PIN-04). */
const withSpan = (memory: Memory, scope: TreeScope, pin: Pin) => ({
  pin,
  span: spanOf(pin.date, personsOf(memory, scope)!.get(pin.personId)!),
});

/**
 * At most `MAX_PINS` copies of the Tree's Pins, ordered by id, each with its span from the Person
 * as saved now. A Tree in `failing` throws. The day query filters before it caps, as the SQL does.
 */
const spanned = (
  memory: Memory,
  scope: TreeScope,
  { day, personId }: { day?: Day; personId?: Pin['personId'] } = {}
): { pin: Pin; span: Validity }[] =>
  structuredClone(
    failIfListed(memory, scope, [...(pinsOf(memory, scope)?.values() ?? [])])
  )
    .filter(pin => personId === undefined || pin.personId === personId)
    .map(pin => withSpan(memory, scope, pin))
    .filter(({ span }) => day === undefined || isCurrentOn(span, day))
    .sort((x, y) => compare(x.pin.id, y.pin.id))
    .slice(0, MAX_PINS);

/**
 * Up to `PAGE_SIZE` copies of the rows whose id is after `after`, ordered by id. Empty for a Tree
 * the Account may not access, and for an `after` that is not a UUID. A Tree in `failing` throws.
 */
const pageOf = <Id extends string, Row extends { id: Id }>(
  memory: Memory,
  scope: TreeScope,
  rows: Map<Id, Row> | undefined,
  after: Id | undefined,
  parse: (id: string) => Id | undefined
): Row[] => {
  const all = failIfListed(memory, scope, [...(rows?.values() ?? [])]);
  const from = after === undefined ? undefined : parse(after);

  if (after !== undefined && from === undefined) {
    return [];
  }

  return structuredClone(
    all
      .filter(row => from === undefined || compare(row.id, from) > 0)
      .sort((x, y) => compare(x.id, y.id))
      .slice(0, PAGE_SIZE)
  );
};

/** The id of the Relationship, if the ids are UUIDs and both Persons are in the Tree. */
const joinable = (
  memory: Memory,
  scope: TreeScope,
  input: RelationshipInput
) => {
  const id = parseRelationshipId(input.id);
  const ends = endsOf(input).map(parsePersonId);
  const owned = personsOf(memory, scope);

  return id !== undefined &&
    owned !== undefined &&
    ends.every(end => end !== undefined && owned.has(end))
    ? id
    : undefined;
};

/**
 * The Pin with its ids as UUIDs in lower case, as Postgres gives them, if its Person and Place are
 * in the Tree.
 */
const pinnable = (
  memory: Memory,
  scope: TreeScope,
  input: PinInput
): PinInput | undefined => {
  const id = parsePinId(input.id);
  const person = parsePersonId(input.personId);
  const place =
    input.placeId === undefined ? undefined : parsePlaceId(input.placeId);
  // A Pin with no Place needs no Place in the Tree (PIN-10).
  const placed =
    input.placeId === undefined ||
    (place !== undefined && placesOf(memory, scope)?.has(place) === true);

  return id !== undefined &&
    person !== undefined &&
    placed &&
    personsOf(memory, scope)?.has(person)
    ? {
        ...input,
        id,
        personId: person,
        ...(place !== undefined && { placeId: place }),
      }
    : undefined;
};

/**
 * Saves `input` at version 1 under `id` unless the id is saved, and gives a copy of the saved row.
 * Gives undefined for a frozen Tree, a Tree the Account may not access and an id that is not valid.
 */
const added = <Id, Input extends { id: Id }>(
  memory: Memory,
  scope: TreeScope,
  rows: Map<Id, { version: number } & Input> | undefined,
  id: Id | undefined,
  input: Input
) => {
  if (frozen(memory, scope) || rows === undefined || id === undefined) {
    return undefined;
  }

  if (!rows.has(id)) {
    rows.set(id, { ...structuredClone(input), id, version: 1 });
  }

  return structuredClone(rows.get(id)!);
};

/**
 * Replaces the row at `id` and raises its version. `not-found` covers the cases of `added`, a
 * missing row and a row that fails `matches`. `conflict` is a stale `version`.
 */
const updated = <Id, Input extends { id: Id }>(
  memory: Memory,
  scope: TreeScope,
  rows: Map<Id, { version: number } & Input> | undefined,
  id: Id | undefined,
  input: Input,
  version: number,
  matches: (saved: Input) => boolean = () => true
) => {
  const saved = id === undefined ? undefined : rows?.get(id);

  if (
    frozen(memory, scope) ||
    rows === undefined ||
    id === undefined ||
    saved === undefined ||
    !matches(saved)
  ) {
    return err('not-found');
  }

  if (saved.version !== version) {
    return err('conflict');
  }

  const next = { ...structuredClone(input), id, version: version + 1 };

  rows.set(id, next);

  return ok(structuredClone(next));
};

const accountMethods = (
  memory: Memory
): Pick<
  TreeStore,
  'addAccount' | 'findAccount' | 'findTree' | 'findTrees'
> => ({
  addAccount: async ({ issuer, subject, treeName }) => {
    const identity = identityOf(issuer, subject);

    if (memory.accounts.has(identity)) {
      return err('exists');
    }

    // A random UUID is always well-formed.
    const accountId = parseAccountId(randomUUID())!;
    const treeId = parseTreeId(randomUUID())!;

    memory.accounts.set(identity, accountId);
    memory.trees.set(treeId, { id: treeId, name: treeName });
    memory.links.set(accountId, new Set([treeId]));

    return ok({ accountId, treeId });
  },
  findAccount: async (issuer, subject) => {
    const id = memory.accounts.get(identityOf(issuer, subject));

    return id === undefined ? undefined : { id };
  },
  findTree: async ({ accountId, treeId }) => {
    const found = memory.trees.get(treeId);

    return found !== undefined && memory.links.get(accountId)?.has(treeId)
      ? { id: found.id, name: found.name }
      : undefined;
  },
  findTrees: async accountId =>
    [...(memory.links.get(accountId) ?? [])].sort().map(id => {
      const { name } = memory.trees.get(id) as Tree;

      return { id, name };
    }),
});

const personMethods = (
  memory: Memory
): Pick<
  TreeStore,
  'addPerson' | 'findPerson' | 'listPersons' | 'pagePersons' | 'updatePerson'
> => ({
  // `findPerson` and `updatePerson` look up the id as sent, so a Person keeps that id.
  addPerson: async ({ person, ...scope }) =>
    added(
      memory,
      scope,
      personsOf(memory, scope),
      parsePersonId(person.id) === undefined ? undefined : person.id,
      person
    ),
  findPerson: async ({ personId, ...scope }) =>
    structuredClone(personsOf(memory, scope)?.get(personId)),
  listPersons: async scope =>
    structuredClone(
      failIfListed(memory, scope, [
        ...(personsOf(memory, scope)?.values() ?? []),
      ])
    )
      .sort(
        (x, y) =>
          compare(x.surname, y.surname) ||
          compare(x.givenNames, y.givenNames) ||
          compare(x.id, y.id)
      )
      .slice(0, MAX_LISTED),
  pagePersons: async ({ after, ...scope }) =>
    pageOf(memory, scope, personsOf(memory, scope), after, parsePersonId),
  updatePerson: async ({ person, version, ...scope }) =>
    updated(
      memory,
      scope,
      personsOf(memory, scope),
      person.id,
      person,
      version
    ),
});

const relationshipMethods = (
  memory: Memory
): Pick<
  TreeStore,
  | 'addRelationship'
  | 'findRelationship'
  | 'listRelationships'
  | 'pageRelationships'
  | 'updateRelationship'
> => ({
  addRelationship: async ({ relationship, ...scope }) =>
    savedOrNotFound(
      added(
        memory,
        scope,
        relationshipsOf(memory, scope),
        joinable(memory, scope, relationship),
        relationship
      )
    ),
  findRelationship: async ({ relationshipId, ...scope }) =>
    structuredClone(
      relationshipsOf(memory, scope)?.get(
        parseRelationshipId(relationshipId) as RelationshipId
      )
    ),
  listRelationships: async scope =>
    structuredClone(
      failIfListed(memory, scope, [
        ...(relationshipsOf(memory, scope)?.values() ?? []),
      ])
    )
      .sort((x, y) => compare(x.id, y.id))
      .slice(0, MAX_RELATIONSHIPS),
  pageRelationships: async ({ after, ...scope }) =>
    pageOf(
      memory,
      scope,
      relationshipsOf(memory, scope),
      after,
      parseRelationshipId
    ),
  updateRelationship: async ({ relationship, version, ...scope }) =>
    updated(
      memory,
      scope,
      relationshipsOf(memory, scope),
      joinable(memory, scope, relationship),
      relationship,
      version,
      saved =>
        saved.type === relationship.type &&
        endsOf(saved).join() === endsOf(relationship).join()
    ),
});

const placeMethods = (
  memory: Memory
): Pick<
  TreeStore,
  'addPlace' | 'findPlace' | 'listPlaces' | 'pagePlaces' | 'updatePlace'
> => ({
  addPlace: async ({ place, ...scope }) =>
    savedOrNotFound(
      added(
        memory,
        scope,
        placesOf(memory, scope),
        parsePlaceId(place.id),
        place
      )
    ),
  findPlace: async ({ placeId, ...scope }) =>
    structuredClone(
      placesOf(memory, scope)?.get(parsePlaceId(placeId) as PlaceId)
    ),
  listPlaces: async scope =>
    structuredClone(
      failIfListed(memory, scope, [
        ...(placesOf(memory, scope)?.values() ?? []),
      ])
    )
      .sort((x, y) => compare(x.id, y.id))
      .slice(0, MAX_PLACES),
  pagePlaces: async ({ after, ...scope }) =>
    pageOf(memory, scope, placesOf(memory, scope), after, parsePlaceId),
  updatePlace: async ({ place, version, ...scope }) =>
    updated(
      memory,
      scope,
      placesOf(memory, scope),
      parsePlaceId(place.id),
      place,
      version
    ),
});

/** The names of one Place with its `version`, or undefined for a Place that the scope does not hold. */
const namesOfPlace = (
  memory: Memory,
  { placeId, ...scope }: { placeId: PlaceId } & TreeScope
) => {
  const id = parsePlaceId(placeId) as PlaceId;
  const place = placesOf(memory, scope)?.get(id);

  return (
    place && {
      names: structuredClone(placeNamesOf(memory, scope)?.get(id) ?? []),
      placeId: id,
      version: place.version,
    }
  );
};

/** The `PlaceNames` row of each Place in `ids` that has a name, in the order of `ids`. */
const namesRows = (
  memory: Memory,
  scope: TreeScope,
  ids: PlaceId[]
): PlaceNames[] => {
  const names = placeNamesOf(memory, scope);
  const places = placesOf(memory, scope);

  return ids.flatMap(placeId =>
    names?.has(placeId)
      ? [
          {
            names: structuredClone(names.get(placeId)!),
            placeId,
            version: places!.get(placeId)!.version,
          },
        ]
      : []
  );
};

const placeNameMethods = (
  memory: Memory
): Pick<
  TreeStore,
  'findPlaceNames' | 'listPlaceNames' | 'pagePlaceNames' | 'replacePlaceNames'
> => ({
  findPlaceNames: async input => namesOfPlace(memory, input),
  listPlaceNames: async scope =>
    namesRows(
      memory,
      scope,
      structuredClone(
        failIfListed(memory, scope, [
          ...(placesOf(memory, scope)?.keys() ?? []),
        ])
      )
        .sort(compare)
        .slice(0, MAX_PLACES)
    ),
  pagePlaceNames: async ({ after, ...scope }) => {
    const from = after === undefined ? undefined : parsePlaceId(after);
    const named = failIfListed(memory, scope, [
      ...(placeNamesOf(memory, scope)?.keys() ?? []),
    ]);

    return after !== undefined && from === undefined
      ? []
      : namesRows(
          memory,
          scope,
          named
            .filter(id => from === undefined || compare(id, from) > 0)
            .sort(compare)
            .slice(0, PAGE_SIZE)
        );
  },
  replacePlaceNames: async ({ names, placeId, version, ...scope }) => {
    const id = parsePlaceId(placeId);
    const places = placesOf(memory, scope);
    const current = id === undefined ? undefined : places?.get(id);
    // A missing Place gives `not-found` before `updated` reads the input.
    const raised = updated(
      memory,
      scope,
      places,
      id,
      current as Place,
      version
    );

    if (!raised.ok) {
      return raised;
    }

    const sorted = structuredClone(names).sort(byFromNameTo);

    if (sorted.length === 0) {
      placeNamesOf(memory, scope)!.delete(id!);
    } else {
      placeNamesOf(memory, scope)!.set(id!, sorted);
    }

    return ok({ ...raised.value, names: structuredClone(sorted) });
  },
});

/**
 * Runs `write` for a Pin at a saved Place, and gives the Place `name` if the Pin saves. The result
 * is `conflict`, and `write` does not run, if the Place has names. The name raises the Place
 * `version` by 1.
 */
const namedPin = async <Refusal extends 'conflict' | 'not-found'>(
  memory: Memory,
  scope: TreeScope,
  { name, placeId }: { name: string; placeId: PlaceId },
  write: () => Promise<Result<Pin, Refusal>>
): Promise<Result<Pin, 'conflict' | Refusal>> => {
  const id = parsePlaceId(placeId);

  if (
    !frozen(memory, scope) &&
    id !== undefined &&
    placeNamesOf(memory, scope)?.has(id) === true
  ) {
    return err('conflict');
  }

  const saved = await write();

  if (saved.ok) {
    const places = placesOf(memory, scope)!;
    const place = places.get(id!)!;

    places.set(id!, { ...place, version: place.version + 1 });
    placeNamesOf(memory, scope)!.set(id!, [{ name }]);
  }

  return saved;
};

/**
 * Saves `place`, then runs `write`. If `write` fails, the Place goes, unless it was saved before
 * the call. A Place that the call makes gets `name` after the Pin saves. A Place saved before keeps
 * its names.
 */
const placedPin = async <Refusal extends 'conflict' | 'not-found'>(
  memory: Memory,
  scope: TreeScope,
  { name, place }: { name: string | undefined; place: PlaceInput },
  write: () => Promise<Result<Pin, Refusal>>
): Promise<Result<Pin, 'not-found' | Refusal>> => {
  const placeId = parsePlaceId(place.id);
  const existed =
    placeId !== undefined && placesOf(memory, scope)?.has(placeId) === true;
  const placed = await placeMethods(memory).addPlace({ ...scope, place });

  if (!placed.ok) {
    return placed;
  }

  const saved = await write();

  if (!saved.ok && !existed) {
    placesOf(memory, scope)?.delete(placeId as PlaceId);
  }

  if (saved.ok && !existed && name !== undefined) {
    placeNamesOf(memory, scope)!.set(placeId!, [{ name }]);
  }

  return saved;
};

const savePinIn = async (
  memory: Memory,
  { pin, ...scope }: { pin: PinInput } & TreeScope
): Promise<Result<Pin, 'not-found'>> => {
  const pinned = pinnable(memory, scope, pin);

  return savedOrNotFound(
    added(memory, scope, pinsOf(memory, scope), pinned?.id, pinned ?? pin)
  );
};

const replacePinIn = async (
  memory: Memory,
  { pin, version, ...scope }: { pin: PinInput; version: number } & TreeScope
): Promise<Result<Pin, 'conflict' | 'not-found'>> => {
  const pinned = pinnable(memory, scope, pin);

  return updated(
    memory,
    scope,
    pinsOf(memory, scope),
    pinned?.id,
    pinned ?? pin,
    version
  );
};

const pinMethods = (
  memory: Memory
): Pick<
  TreeStore,
  | 'addPin'
  | 'addPinAt'
  | 'findPin'
  | 'listPersonPins'
  | 'listPins'
  | 'listPinsOn'
  | 'pagePins'
  | 'updatePin'
  | 'updatePinAt'
> => {
  const savePin = (input: { pin: PinInput } & TreeScope) =>
    savePinIn(memory, input);
  const replacePin = (input: { pin: PinInput; version: number } & TreeScope) =>
    replacePinIn(memory, input);

  return {
    addPin: async ({ name, pin, ...scope }) =>
      name === undefined || pin.placeId === undefined
        ? savePin({ ...scope, pin })
        : namedPin(memory, scope, { name, placeId: pin.placeId }, () =>
            savePin({ ...scope, pin })
          ),
    addPinAt: async ({ name, pin, place, ...scope }) =>
      placedPin(memory, scope, { name, place }, () =>
        savePin({ ...scope, pin: { ...pin, placeId: place.id } })
      ),
    findPin: async ({ pinId, ...scope }) =>
      structuredClone(pinsOf(memory, scope)?.get(parsePinId(pinId) as PinId)),
    listPersonPins: async ({ personId, ...scope }) =>
      spanned(memory, scope, { personId }).map(({ pin, span }) => ({
        ...pin,
        span,
      })),
    listPins: async scope =>
      spanned(memory, scope).map(({ pin, span }) => ({ ...pin, span })),
    listPinsOn: async ({ day, ...scope }) =>
      spanned(memory, scope, { day }).map(({ pin }) => pin),
    pagePins: async ({ after, ...scope }) =>
      pageOf(memory, scope, pinsOf(memory, scope), after, parsePinId).map(
        pin => ({ ...pin, span: withSpan(memory, scope, pin).span })
      ),
    updatePin: async ({ name, pin, version, ...scope }) =>
      name === undefined || pin.placeId === undefined
        ? replacePin({ ...scope, pin, version })
        : namedPin(memory, scope, { name, placeId: pin.placeId }, () =>
            replacePin({ ...scope, pin, version })
          ),
    updatePinAt: async ({ name, pin, place, version, ...scope }) =>
      placedPin(memory, scope, { name, place }, () =>
        replacePin({
          ...scope,
          pin: { ...pin, placeId: place.id },
          version,
        })
      ),
  };
};

/**
 * A TreeStore in memory, for tests and the test-only adapters. `seed` Accounts may have no Tree.
 * A seed Tree may hold People and Relationships, saved at version 1. The eleven writes refuse a Tree
 * in `readOnly` as they refuse a Tree the Account may not access. The list reads and page reads of
 * a Tree in `failing` throw.
 */
export const memoryStore = (
  seed: SeedAccount[] = [],
  readOnly: TreeId[] = [],
  failing: TreeId[] = []
): TreeStore => {
  const memory = seeded(seed, readOnly, failing);

  return {
    ...accountMethods(memory),
    ...personMethods(memory),
    ...pinMethods(memory),
    ...placeMethods(memory),
    ...placeNameMethods(memory),
    ...relationshipMethods(memory),
  };
};
