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
import { spanOf } from '#ks/lib/domain/pins/span.mts';
import { endsOf } from '#ks/lib/domain/relationships/rules.mts';
import { err, ok } from '#ks/lib/domain/result/result.mts';
import { isCurrentOn } from '#ks/lib/domain/validity/validity.mts';
import {
  MAX_LISTED,
  MAX_PINS,
  MAX_PLACES,
  MAX_RELATIONSHIPS,
  PAGE_SIZE,
} from '#ks/server/trees/caps.mts';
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

type Saved<Input> = { version: number } & Input;

/** A write to one row: its table, its id if the ids are valid, and the new values. */
type Write<Id, Input> = {
  id: Id | undefined;
  input: Input;
  rows: Map<Id, Saved<Input>> | undefined;
};

/** Code-point order: the byte order of UTF-8, as `collate "C"` gives in Postgres. */
const compare = (x: string, y: string): number =>
  Buffer.compare(Buffer.from(x), Buffer.from(y));

/** Each row of `inputs` at version 1, by id. */
const firstVersions = <Id, Input extends { id: Id }>(
  inputs: Input[] = []
): Map<Id, Saved<Input>> =>
  new Map(
    inputs.map(input => [input.id, { ...structuredClone(input), version: 1 }])
  );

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
      memory.persons.set(tree.id, firstVersions(tree.persons));
      memory.relationships.set(tree.id, firstVersions(tree.relationships));
    }
  }

  return memory;
};

const reaches = (
  { links, trees }: Memory,
  { accountId, treeId }: TreeScope
): boolean => links.get(accountId)?.has(treeId) === true && trees.has(treeId);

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
  if (memory.failing.includes(scope.treeId) && reaches(memory, scope)) {
    throw new Error('The fixture Tree failed to load.');
  }

  return rows;
};

/** Reads the rows of a Tree in one table if the Account may access the Tree; undefined otherwise. */
const tableOf =
  <Id, Row>(pick: (memory: Memory) => Map<TreeId, Map<Id, Row>>) =>
  (memory: Memory, scope: TreeScope): Map<Id, Row> | undefined => {
    const table = pick(memory);

    return reaches(memory, scope)
      ? (table.get(scope.treeId) ??
          table.set(scope.treeId, new Map()).get(scope.treeId)!)
      : undefined;
  };

const personsOf = tableOf(tables => tables.persons);
const placesOf = tableOf(tables => tables.places);
const pinsOf = tableOf(tables => tables.pins);
const placeNamesOf = tableOf(tables => tables.placeNames);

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
  { id, input, rows }: Write<Id, Input>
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
  { id, input, rows }: Write<Id, Input>,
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

type Ordered = { id: string };

const byId = (x: Ordered, y: Ordered): number => compare(x.id, y.id);

/** The methods that each kind shares, on copies of its rows. */
const kindOf = <Id extends string, Input extends { id: Id }>(
  memory: Memory,
  rowsIn: (
    memory: Memory,
    scope: TreeScope
  ) => Map<Id, Saved<Input>> | undefined,
  parse: (id: string) => Id | undefined
) => ({
  /** `id` is undefined for an input that the Tree refuses. */
  add: (scope: TreeScope, id: Id | undefined, input: Input) =>
    added(memory, scope, { id, input, rows: rowsIn(memory, scope) }),
  find: async (scope: TreeScope, id: string) =>
    structuredClone(rowsIn(memory, scope)?.get(parse(id) as Id)),
  /** At most `cap` rows. A Tree in `failing` throws. */
  list:
    (cap: number, order: (x: Saved<Input>, y: Saved<Input>) => number = byId) =>
    async (scope: TreeScope) =>
      structuredClone(
        failIfListed(memory, scope, [
          ...(rowsIn(memory, scope)?.values() ?? []),
        ])
      )
        .sort(order)
        .slice(0, cap),
  page: async ({ after, ...scope }: { after?: Id } & TreeScope) =>
    pageOf(memory, scope, rowsIn(memory, scope), after, parse),
  update: async (
    scope: TreeScope,
    id: Id | undefined,
    { input, version }: { input: Input; version: number },
    matches?: (saved: Input) => boolean
  ) =>
    updated(
      memory,
      scope,
      { id, input, rows: rowsIn(memory, scope) },
      version,
      matches
    ),
});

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

/** The kinds of a store, each over its own table. */
const kindsOf = (memory: Memory) => ({
  persons: kindOf(memory, personsOf, parsePersonId),
  pins: kindOf(memory, pinsOf, parsePinId),
  places: kindOf(memory, placesOf, parsePlaceId),
  relationships: kindOf<RelationshipId, RelationshipInput>(
    memory,
    tableOf(tables => tables.relationships),
    parseRelationshipId
  ),
});

/** The reads of the kinds. The Pins have more of them, in `pinMethods`. */
const readMethods = (
  memory: Memory
): Pick<
  TreeStore,
  | 'findPerson'
  | 'findPin'
  | 'findPlace'
  | 'findRelationship'
  | 'listPersons'
  | 'listPlaces'
  | 'listRelationships'
  | 'pagePersons'
  | 'pagePins'
  | 'pagePlaces'
  | 'pageRelationships'
> => {
  const { persons, pins, places, relationships } = kindsOf(memory);

  return {
    // A Person keeps the id as sent, so this looks it up as sent.
    findPerson: async ({ personId, ...scope }) =>
      structuredClone(personsOf(memory, scope)?.get(personId)),
    findPin: ({ pinId, ...scope }) => pins.find(scope, pinId),
    findPlace: ({ placeId, ...scope }) => places.find(scope, placeId),
    findRelationship: ({ relationshipId, ...scope }) =>
      relationships.find(scope, relationshipId),
    listPersons: persons.list(
      MAX_LISTED,
      (x, y) =>
        compare(x.surname, y.surname) ||
        compare(x.givenNames, y.givenNames) ||
        byId(x, y)
    ),
    listPlaces: places.list(MAX_PLACES),
    listRelationships: relationships.list(MAX_RELATIONSHIPS),
    pagePersons: persons.page,
    pagePins: async ({ after, ...scope }) =>
      (await pins.page({ ...scope, after })).map(pin => ({
        ...pin,
        span: withSpan(memory, scope, pin).span,
      })),
    pagePlaces: places.page,
    pageRelationships: relationships.page,
  };
};

const personMethods = (
  memory: Memory
): Pick<TreeStore, 'addPerson' | 'updatePerson'> => {
  const { persons } = kindsOf(memory);

  return {
    // `findPerson` and `updatePerson` look up the id as sent, so a Person keeps that id.
    addPerson: async ({ person, ...scope }) =>
      persons.add(
        scope,
        parsePersonId(person.id) === undefined ? undefined : person.id,
        person
      ),
    updatePerson: ({ person, version, ...scope }) =>
      persons.update(scope, person.id, { input: person, version }),
  };
};

const relationshipMethods = (
  memory: Memory
): Pick<TreeStore, 'addRelationship' | 'updateRelationship'> => {
  const { relationships } = kindsOf(memory);

  return {
    addRelationship: async ({ relationship, ...scope }) =>
      savedOrNotFound(
        relationships.add(
          scope,
          joinable(memory, scope, relationship),
          relationship
        )
      ),
    updateRelationship: ({ relationship, version, ...scope }) =>
      relationships.update(
        scope,
        joinable(memory, scope, relationship),
        { input: relationship, version },
        saved =>
          saved.type === relationship.type &&
          endsOf(saved).join() === endsOf(relationship).join()
      ),
  };
};

const placeMethods = (
  memory: Memory
): Pick<TreeStore, 'addPlace' | 'updatePlace'> => {
  const { places } = kindsOf(memory);

  return {
    addPlace: async ({ place, ...scope }) =>
      savedOrNotFound(places.add(scope, parsePlaceId(place.id), place)),
    updatePlace: ({ place, version, ...scope }) =>
      places.update(scope, parsePlaceId(place.id), { input: place, version }),
  };
};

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
  pagePlaceNames: async ({ after, ...scope }) =>
    namesRows(
      memory,
      scope,
      pageOf(
        memory,
        scope,
        new Map(
          [...(placeNamesOf(memory, scope)?.keys() ?? [])].map(id => [
            id,
            { id },
          ])
        ),
        after,
        parsePlaceId
      ).map(({ id }) => id)
    ),
  replacePlaceNames: async ({ names, placeId, version, ...scope }) => {
    const id = parsePlaceId(placeId);
    const places = placesOf(memory, scope);
    const current = id === undefined ? undefined : places?.get(id);
    // A missing Place gives `not-found` before `updated` reads the input.
    const raised = updated(
      memory,
      scope,
      { id, input: current as Place, rows: places },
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

const pinMethods = (
  memory: Memory
): Pick<
  TreeStore,
  | 'addPin'
  | 'addPinAt'
  | 'listPersonPins'
  | 'listPins'
  | 'listPinsOn'
  | 'updatePin'
  | 'updatePinAt'
> => {
  const { pins } = kindsOf(memory);

  const savePin = async (scope: TreeScope, pin: PinInput) => {
    const pinned = pinnable(memory, scope, pin);

    return savedOrNotFound(pins.add(scope, pinned?.id, pinned ?? pin));
  };

  const replacePin = (scope: TreeScope, pin: PinInput, version: number) => {
    const pinned = pinnable(memory, scope, pin);

    return pins.update(scope, pinned?.id, { input: pinned ?? pin, version });
  };

  /** Runs `write` for a Pin that may name its saved Place. */
  const atSaved = <Refusal extends 'conflict' | 'not-found'>(
    scope: TreeScope,
    { name, placeId }: { name?: string; placeId?: PlaceId },
    write: () => Promise<Result<Pin, Refusal>>
  ): Promise<Result<Pin, 'conflict' | Refusal>> =>
    name === undefined || placeId === undefined
      ? write()
      : namedPin(memory, scope, { name, placeId }, write);

  return {
    addPin: ({ name, pin, ...scope }) =>
      atSaved(scope, { name, placeId: pin.placeId }, () => savePin(scope, pin)),
    addPinAt: ({ name, pin, place, ...scope }) =>
      placedPin(memory, scope, { name, place }, () =>
        savePin(scope, { ...pin, placeId: place.id })
      ),
    listPersonPins: async ({ personId, ...scope }) =>
      spanned(memory, scope, { personId }).map(({ pin, span }) => ({
        ...pin,
        span,
      })),
    listPins: async scope =>
      spanned(memory, scope).map(({ pin, span }) => ({ ...pin, span })),
    listPinsOn: async ({ day, ...scope }) =>
      spanned(memory, scope, { day }).map(({ pin }) => pin),
    updatePin: ({ name, pin, version, ...scope }) =>
      atSaved(scope, { name, placeId: pin.placeId }, () =>
        replacePin(scope, pin, version)
      ),
    updatePinAt: ({ name, pin, place, version, ...scope }) =>
      placedPin(memory, scope, { name, place }, () =>
        replacePin(scope, { ...pin, placeId: place.id }, version)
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
    ...readMethods(memory),
    ...personMethods(memory),
    ...pinMethods(memory),
    ...placeMethods(memory),
    ...placeNameMethods(memory),
    ...relationshipMethods(memory),
  };
};
