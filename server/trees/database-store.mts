import type { Selectable, SelectQueryBuilder } from 'kysely';

import { sql } from 'kysely';

import type { FuzzyDate } from '#ks/lib/domain/dates/types.ts';
import type { PersonId, PlaceId } from '#ks/lib/domain/ids/types.ts';
import type { Person, PersonInput } from '#ks/lib/domain/persons/types.ts';
import type { Pin, PinInput, SpannedPin } from '#ks/lib/domain/pins/types.ts';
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
import type { TreeScope, TreeStore } from '#ks/lib/domain/trees/types.ts';
import type { createDb } from '#ks/server/db/database.mts';
import type { Database, FuzzyDateColumnsOf } from '#ks/server/db/types.ts';

import { fuzzyDateOf } from '#ks/lib/domain/dates/fuzzy-date.mts';
import {
  parseAccountId,
  parsePersonId,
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
import { savedOrNotFound } from '#ks/server/trees/saved.mts';
import { isVersion } from '#ks/server/trees/version.mts';

type Db = ReturnType<typeof createDb>;

/** The six columns of a FuzzyDate under `prefix`, all null for no date. */
const dateColumns = <Prefix extends string>(
  prefix: Prefix,
  date?: FuzzyDate
): FuzzyDateColumnsOf<Prefix> =>
  Object.fromEntries(
    Object.entries({
      date1: date?.date1 ?? null,
      date2: date?.date2 ?? null,
      precision: date?.precision ?? null,
      qualifier: date?.qualifier ?? null,
      validFrom: date?.validFrom ?? null,
      validTo: date?.validTo ?? null,
    }).map(([key, value]) => [
      `${prefix}${key[0].toUpperCase()}${key.slice(1)}`,
      value,
    ])
  ) as FuzzyDateColumnsOf<Prefix>;

/** The FuzzyDate from stored parts, or undefined for no date. */
const dateOf = (
  qualifier: FuzzyDateColumnsOf<'x'>['xQualifier'],
  date1: null | string,
  date2: null | string
): FuzzyDate | undefined =>
  qualifier === null || date1 === null
    ? undefined
    : fuzzyDateOf(qualifier, date1, date2 ?? undefined);

/** The columns a save writes. The Tree and Person ids are not among them. */
const fieldsOf = (person: PersonInput) => ({
  ...dateColumns('birth', person.birth),
  ...dateColumns('death', person.death),
  deceased: person.deceased,
  givenNames: person.givenNames,
  maidenName: person.maidenName,
  notes: person.notes,
  sex: person.sex,
  surname: person.surname,
  variants: person.variants,
});

const personOf = (row: Selectable<Database['person']>): Person => {
  const birth = dateOf(row.birthQualifier, row.birthDate1, row.birthDate2);
  const death = dateOf(row.deathQualifier, row.deathDate1, row.deathDate2);

  return {
    ...(birth === undefined ? {} : { birth }),
    ...(death === undefined ? {} : { death }),
    deceased: row.deceased,
    givenNames: row.givenNames,
    id: row.id,
    maidenName: row.maidenName,
    notes: row.notes,
    sex: row.sex,
    surname: row.surname,
    variants: row.variants,
    version: row.version,
  };
};

/** The columns a save writes, apart from the Tree id, the id and the Persons. */
const relationshipFieldsOf = (relationship: RelationshipInput) => ({
  ...dateColumns(
    'start',
    relationship.type === 'spouse' ? relationship.marriage : undefined
  ),
  ...dateColumns(
    'end',
    relationship.type === 'spouse' ? relationship.divorce : undefined
  ),
  subtype: relationship.type === 'parent' ? relationship.subtype : null,
});

const relationshipOf = (
  row: Selectable<Database['relationship']>
): Relationship => {
  if (row.type === 'parent') {
    return {
      childId: row.personB,
      id: row.id,
      parentId: row.personA,
      subtype: row.subtype!,
      type: 'parent',
      version: row.version,
    };
  }

  const marriage = dateOf(row.startQualifier, row.startDate1, row.startDate2);
  const divorce = dateOf(row.endQualifier, row.endDate1, row.endDate2);

  return {
    ...(divorce === undefined ? {} : { divorce }),
    id: row.id,
    ...(marriage === undefined ? {} : { marriage }),
    personAId: row.personA,
    personBId: row.personB,
    type: 'spouse',
    version: row.version,
  };
};

const placeOf = (row: Selectable<Database['place']>): Place => ({
  id: row.id,
  latitude: row.latitude,
  longitude: row.longitude,
  precision: row.precision,
  version: row.version,
});

/** The columns a save writes, apart from the Tree id and the id. */
const placeFieldsOf = (place: PlaceInput) => ({
  latitude: place.latitude,
  longitude: place.longitude,
  precision: place.precision,
});

const selectPlace = (db: Db, { treeId }: TreeScope) =>
  db.selectFrom('place').selectAll().where('treeId', '=', treeId);

/**
 * The Tree's Place names in the order of D8: Place id, then From day (no From first), then name in
 * code-point order, then To day (no To last). `collate "C"` compares bytes in a UTF-8 database.
 */
const selectPlaceNames = (db: Db, { treeId }: TreeScope) =>
  db
    .selectFrom('placeName')
    .selectAll('placeName')
    .where('placeName.treeId', '=', treeId)
    .orderBy('placeName.placeId')
    .orderBy(sql`place_name.from_valid_from asc nulls first`)
    .orderBy(sql`place_name.name collate "C"`)
    .orderBy(sql`place_name.to_valid_to asc nulls last`);

const placeNameOf = (row: Selectable<Database['placeName']>): PlaceName => {
  const from = dateOf(row.fromQualifier, row.fromDate1, row.fromDate2);
  const to = dateOf(row.toQualifier, row.toDate1, row.toDate2);

  return {
    ...(from === undefined ? {} : { from }),
    name: row.name,
    ...(to === undefined ? {} : { to }),
  };
};

/** Replaces the names of a Place in the transaction `trx`. */
const writePlaceNames = async (
  trx: Db,
  scope: TreeScope,
  placeId: PlaceId,
  names: PlaceName[]
): Promise<PlaceName[]> => {
  await trx
    .deleteFrom('placeName')
    .where('treeId', '=', scope.treeId)
    .where('placeId', '=', placeId)
    .execute();

  if (names.length === 0) {
    return [];
  }

  await trx
    .insertInto('placeName')
    .values(
      names.map(entry => ({
        ...dateColumns('from', entry.from),
        ...dateColumns('to', entry.to),
        name: entry.name,
        placeId,
        treeId: scope.treeId,
      }))
    )
    .execute();

  return (
    await selectPlaceNames(trx, scope).where('placeId', '=', placeId).execute()
  ).map(placeNameOf);
};

const selectRelationship = (db: Db, { treeId }: TreeScope) =>
  db.selectFrom('relationship').selectAll().where('treeId', '=', treeId);

/** Whether the Tree holds every Person of `ends`. */
const bothInTree = async (
  db: Db,
  { treeId }: TreeScope,
  ends: readonly [PersonId, PersonId]
): Promise<boolean> => {
  const wanted = new Set(ends);
  const found = await db
    .selectFrom('person')
    .where('treeId', '=', treeId)
    .where('id', 'in', [...wanted])
    .select('id')
    .execute();

  return found.length === wanted.size;
};

/**
 * Whether the ids are UUIDs and the Account may access the Tree. A method asks first, so
 * another Account's Tree and a malformed id give what a missing Tree gives.
 */
const reaches = async (
  db: Db,
  { accountId, treeId }: TreeScope,
  ...ids: string[]
): Promise<boolean> =>
  parseAccountId(accountId) !== undefined &&
  parseTreeId(treeId) !== undefined &&
  ids.every(id => parsePersonId(id) !== undefined) &&
  (await db
    .selectFrom('treeAccount')
    .where('accountId', '=', accountId)
    .where('treeId', '=', treeId)
    .select('treeId')
    .executeTakeFirst()) !== undefined;

const selectPin = (db: Db, { treeId }: TreeScope) =>
  db.selectFrom('pin').selectAll().where('treeId', '=', treeId);

/** The columns a save writes, apart from the Tree id and the id. */
const pinFieldsOf = (pin: PinInput) => ({
  address: pin.address,
  dateDate1: pin.date.date1,
  dateDate2: pin.date.date2 ?? null,
  datePrecision: pin.date.precision,
  dateQualifier: pin.date.qualifier,
  dateValidFrom: pin.date.validFrom,
  // `fuzzyDateOf` always sets an end day; the `pin` table requires one.
  dateValidTo: pin.date.validTo!,
  eventType: pin.eventType,
  notes: pin.notes,
  personId: pin.personId,
  placeId: pin.placeId ?? null,
  sources: pin.sources,
});

const pinOf = (row: Selectable<Database['pin']>): Pin => ({
  address: row.address,
  date: fuzzyDateOf(
    row.dateQualifier,
    row.dateDate1,
    row.dateDate2 ?? undefined
  ),
  eventType: row.eventType,
  id: row.id,
  notes: row.notes,
  personId: row.personId,
  // A Pin with no Place has no `placeId` key, as in memory (PIN-10).
  ...(row.placeId !== null && { placeId: row.placeId }),
  sources: row.sources,
  version: row.version,
});

/** The Tree's Pins with the birth and death columns of each Pin's Person. */
const joinSpanned = (db: Db, { treeId }: TreeScope) =>
  db
    .selectFrom('pin')
    .innerJoin('person', join =>
      join
        .onRef('person.treeId', '=', 'pin.treeId')
        .onRef('person.id', '=', 'pin.personId')
    )
    .where('pin.treeId', '=', treeId)
    .selectAll('pin')
    .select([
      'person.birthDate1',
      'person.birthDate2',
      'person.birthQualifier',
      'person.deathDate1',
      'person.deathDate2',
      'person.deathQualifier',
    ]);

/** The Pins of `joinSpanned`, ordered by id and capped. */
const selectSpanned = (db: Db, scope: TreeScope) =>
  joinSpanned(db, scope).orderBy('pin.id').limit(MAX_PINS);

const spannedPinOf = (
  row: Awaited<ReturnType<ReturnType<typeof joinSpanned>['execute']>>[number]
): SpannedPin => {
  const pin = pinOf(row);
  const birth = dateOf(row.birthQualifier, row.birthDate1, row.birthDate2);
  const death = dateOf(row.deathQualifier, row.deathDate1, row.deathDate2);

  return { ...pin, span: spanOf(pin.date, { birth, death }) };
};

/** Whether the Tree holds the Person of `pin`, and its Place if it has one. */
const pinnable = async (
  db: Db,
  { treeId }: TreeScope,
  pin: PinInput
): Promise<boolean> =>
  (await db
    .selectFrom('person')
    .where('treeId', '=', treeId)
    .where('id', '=', pin.personId)
    .select('id')
    .executeTakeFirst()) !== undefined &&
  (pin.placeId === undefined ||
    (await db
      .selectFrom('place')
      .where('treeId', '=', treeId)
      .where('id', '=', pin.placeId)
      .select('id')
      .executeTakeFirst()) !== undefined);

/** The ids of `pin` that `added` and `updated` check, with no entry for a missing Place. */
const pinIds = (pin: PinInput): string[] =>
  pin.placeId === undefined
    ? [pin.id, pin.personId]
    : [pin.id, pin.personId, pin.placeId];

const selectPerson = (db: Db, { treeId }: TreeScope) =>
  db.selectFrom('person').selectAll().where('treeId', '=', treeId);

/**
 * The add flow that each kind shares: refuse, insert, then read the row. `check` is an extra refusal.
 * An insert on a saved id changes nothing, so an add that repeats returns the saved row.
 */
const added = async <Row, Entity>(
  db: Db,
  scope: TreeScope,
  {
    check,
    ids,
    insert,
    map,
    read,
  }: {
    check?: () => Promise<boolean>;
    ids: readonly string[];
    insert: () => Promise<unknown>;
    map: (row: Row) => Entity;
    read: () => Promise<Row>;
  }
): Promise<Entity | undefined> => {
  if (
    !(await reaches(db, scope, ...ids)) ||
    (check !== undefined && !(await check()))
  ) {
    return undefined;
  }

  await insert();

  return map(await read());
};

/**
 * The versioned update that each kind shares. Each kind passes its own typed queries: Kysely does
 * not type `.set(...)` for a generic table. `exists` tells a missing row from a stale version.
 * `check` is an extra refusal.
 */
const updated = async <Row, Entity>(
  db: Db,
  scope: TreeScope,
  {
    check,
    exists,
    ids,
    map,
    update,
    version,
  }: {
    check?: () => Promise<boolean>;
    exists: () => Promise<unknown>;
    ids: readonly string[];
    map: (row: Row) => Entity;
    update: () => Promise<Row | undefined>;
    version: number;
  }
): Promise<Result<Entity, 'conflict' | 'not-found'>> => {
  if (
    !(await reaches(db, scope, ...ids)) ||
    (check !== undefined && !(await check()))
  ) {
    return err('not-found');
  }

  // A version that is not an `int4` matches no row, as in memory, and Postgres does not throw.
  const row = isVersion(version) ? await update() : undefined;

  if (row !== undefined) {
    return ok(map(row));
  }

  // Zero rows: the row is missing or differs in its key, or its version changed.
  return err((await exists()) === undefined ? 'not-found' : 'conflict');
};

/** `atomic` throws this error to cancel the transaction. It carries the error of the refused write. */
class PinRefused extends Error {
  refusal: 'conflict' | 'not-found' = 'not-found';
}

/**
 * Runs `body` in a transaction. If `body` returns an error, nothing saves, and the result is that
 * error.
 */
const atomic = async <Refusal extends 'conflict' | 'not-found'>(
  db: Db,
  body: (trx: Db) => Promise<Result<Pin, Refusal>>
): Promise<Result<Pin, Refusal>> => {
  try {
    return await db.transaction().execute(async trx => {
      const saved = await body(trx);

      if (!saved.ok) {
        throw Object.assign(new PinRefused(), { refusal: saved.error });
      }

      return saved;
    });
  } catch (error) {
    if (error instanceof PinRefused) {
      return err(error.refusal as Refusal);
    }

    throw error;
  }
};

/** Whether the Tree already holds the Place. A malformed id finds nothing, as `reaches` does. */
const placeSaved = async (
  db: Db,
  scope: TreeScope,
  placeId: PlaceId
): Promise<boolean> =>
  (await reaches(db, scope, placeId)) &&
  (await db
    .selectFrom('place')
    .where('treeId', '=', scope.treeId)
    .where('id', '=', placeId)
    .select('id')
    .executeTakeFirst()) !== undefined;

/**
 * Saves `place`, then runs `write` on the same transaction. If either fails, nothing saves, and the
 * result is the error of the failed step. A Place that the call makes gets `name` at version 1. A
 * Place saved before keeps its names.
 */
const placedPin = async <Refusal extends 'conflict' | 'not-found'>(
  db: Db,
  scope: TreeScope,
  { name, place }: { name: string | undefined; place: PlaceInput },
  write: (trx: Db) => Promise<Result<Pin, Refusal>>
): Promise<Result<Pin, 'not-found' | Refusal>> =>
  atomic<'not-found' | Refusal>(db, async trx => {
    const existed = await placeSaved(trx, scope, place.id);
    const placed = await databaseStore(trx).addPlace({ ...scope, place });

    if (!placed.ok) {
      return placed;
    }

    if (!existed && name !== undefined) {
      await writePlaceNames(trx, scope, place.id, [{ name }]);
    }

    return write(trx);
  });

/**
 * Names the saved Place and runs `write` on the same transaction. The version update runs first, so
 * its row lock orders two saves. If the Place has names, the result is `conflict`, and nothing
 * saves. A Place that is not in the Tree gets no name, and `write` gives its error.
 */
const namedPin = async <Refusal extends 'conflict' | 'not-found'>(
  db: Db,
  scope: TreeScope,
  { name, placeId }: { name: string; placeId: PlaceId },
  write: (trx: Db) => Promise<Result<Pin, Refusal>>
): Promise<Result<Pin, 'conflict' | Refusal>> =>
  atomic<'conflict' | Refusal>(db, async trx => {
    const raised = (await reaches(trx, scope, placeId))
      ? await trx
          .updateTable('place')
          .set({ updatedAt: sql`now()`, version: sql`version + 1` })
          .where('treeId', '=', scope.treeId)
          .where('id', '=', placeId)
          .returning('id')
          .executeTakeFirst()
      : undefined;

    if (raised !== undefined) {
      const named = await trx
        .selectFrom('placeName')
        .where('treeId', '=', scope.treeId)
        .where('placeId', '=', placeId)
        .select('placeId')
        .executeTakeFirst();

      if (named !== undefined) {
        return err('conflict');
      }

      await writePlaceNames(trx, scope, placeId, [{ name }]);
    }

    return write(trx);
  });

const accountStore = (
  db: Db
): Pick<
  TreeStore,
  'addAccount' | 'findAccount' | 'findTree' | 'findTrees'
> => ({
  addAccount: ({ issuer, subject, treeName }) =>
    db.transaction().execute(async trx => {
      const account = await trx
        .insertInto('account')
        .values({ issuer, subject })
        .onConflict(conflict =>
          conflict.columns(['issuer', 'subject']).doNothing()
        )
        .returning('id')
        .executeTakeFirst();

      if (account === undefined) {
        return err('exists');
      }

      const tree = await trx
        .insertInto('tree')
        .values({ name: treeName })
        .returning('id')
        .executeTakeFirstOrThrow();

      await trx
        .insertInto('treeAccount')
        .values({ accountId: account.id, treeId: tree.id })
        .execute();

      return ok({ accountId: account.id, treeId: tree.id });
    }),
  findAccount: async (issuer, subject) =>
    db
      .selectFrom('account')
      .where('issuer', '=', issuer)
      .where('subject', '=', subject)
      .select('id')
      .executeTakeFirst(),
  findTree: async ({ accountId, treeId }) =>
    parseAccountId(accountId) && parseTreeId(treeId)
      ? db
          .selectFrom('tree')
          .innerJoin('treeAccount', 'treeAccount.treeId', 'tree.id')
          .where('treeAccount.accountId', '=', accountId)
          .where('tree.id', '=', treeId)
          .select(['tree.id', 'tree.name'])
          .executeTakeFirst()
      : undefined,
  findTrees: async accountId =>
    parseAccountId(accountId)
      ? db
          .selectFrom('tree')
          .innerJoin('treeAccount', 'treeAccount.treeId', 'tree.id')
          .where('treeAccount.accountId', '=', accountId)
          .orderBy('tree.id')
          .select(['tree.id', 'tree.name'])
          .execute()
      : [],
});

const personStore = (
  db: Db
): Pick<TreeStore, 'addPerson' | 'findPerson' | 'listPersons'> => ({
  addPerson: ({ person, ...scope }) =>
    added(db, scope, {
      ids: [person.id],
      insert: () =>
        db
          .insertInto('person')
          .values({ ...fieldsOf(person), id: person.id, treeId: scope.treeId })
          .onConflict(conflict =>
            conflict.columns(['treeId', 'id']).doNothing()
          )
          .execute(),
      map: personOf,
      read: () =>
        selectPerson(db, scope)
          .where('id', '=', person.id)
          .executeTakeFirstOrThrow(),
    }),
  findPerson: async ({ personId, ...scope }) => {
    const row = (await reaches(db, scope, personId))
      ? await selectPerson(db, scope)
          .where('id', '=', personId)
          .executeTakeFirst()
      : undefined;

    return row === undefined ? undefined : personOf(row);
  },
  // In a UTF-8 database `collate "C"` compares bytes, which is code-point order, as the memory store does.
  listPersons: async scope =>
    (await reaches(db, scope))
      ? (
          await selectPerson(db, scope)
            .orderBy(sql`surname collate "C"`)
            .orderBy(sql`given_names collate "C"`)
            .orderBy('id')
            .limit(MAX_LISTED)
            .execute()
        ).map(personOf)
      : [],
});

/** The ids that `reaches` checks for a page read: `after`, if given. */
const afterIds = (after: string | undefined): string[] =>
  after === undefined ? [] : [after];

/**
 * One page of rows by id. The primary key `(tree_id, id)` serves the range scan, so a page is one
 * small query. A malformed `after` gives an empty page and never reaches Postgres.
 */
const paged = async <Row, Out>(
  db: Db,
  scope: TreeScope,
  after: string | undefined,
  {
    idColumn = 'id',
    map,
    select,
  }: {
    /** The column to compare and order by. The Pin join has two `id` columns, so it names `pin.id`. */
    idColumn?: string;
    map: (row: Row) => Out;
    select: () => SelectQueryBuilder<
      Database,
      'person' | 'pin' | 'place' | 'relationship',
      Row
    >;
  }
): Promise<Out[]> => {
  if (!(await reaches(db, scope, ...afterIds(after)))) {
    return [];
  }

  const rows = await select()
    .$if(after !== undefined, query =>
      query.where(sql.ref(idColumn), '>', after!)
    )
    .orderBy(sql.ref(idColumn))
    .limit(PAGE_SIZE)
    .execute();

  return rows.map(map);
};

const pageStore = (
  db: Db
): Pick<
  TreeStore,
  'pagePersons' | 'pagePins' | 'pagePlaces' | 'pageRelationships'
> => ({
  pagePersons: ({ after, ...scope }) =>
    paged(db, scope, after, {
      map: personOf,
      select: () => selectPerson(db, scope),
    }),
  pagePins: ({ after, ...scope }) =>
    paged(db, scope, after, {
      idColumn: 'pin.id',
      map: spannedPinOf,
      select: () => joinSpanned(db, scope),
    }),
  pagePlaces: ({ after, ...scope }) =>
    paged(db, scope, after, {
      map: placeOf,
      select: () => selectPlace(db, scope),
    }),
  pageRelationships: ({ after, ...scope }) =>
    paged(db, scope, after, {
      map: relationshipOf,
      select: () => selectRelationship(db, scope),
    }),
});

const personUpdate = (db: Db): Pick<TreeStore, 'updatePerson'> => ({
  updatePerson: ({ person, version, ...scope }) =>
    updated(db, scope, {
      exists: () =>
        selectPerson(db, scope)
          .where('id', '=', person.id)
          .select('id')
          .executeTakeFirst(),
      ids: [person.id],
      map: personOf,
      update: () =>
        db
          .updateTable('person')
          .set({
            ...fieldsOf(person),
            updatedAt: sql`now()`,
            version: sql`version + 1`,
          })
          .where('treeId', '=', scope.treeId)
          .where('id', '=', person.id)
          .where('version', '=', version)
          .returningAll()
          .executeTakeFirst(),
      version,
    }),
});

const placeStore = (
  db: Db
): Pick<TreeStore, 'addPlace' | 'findPlace' | 'listPlaces'> => ({
  addPlace: async ({ place, ...scope }) =>
    savedOrNotFound(
      await added(db, scope, {
        ids: [place.id],
        insert: () =>
          db
            .insertInto('place')
            .values({
              ...placeFieldsOf(place),
              id: place.id,
              treeId: scope.treeId,
            })
            .onConflict(conflict =>
              conflict.columns(['treeId', 'id']).doNothing()
            )
            .execute(),
        map: placeOf,
        read: () =>
          selectPlace(db, scope)
            .where('id', '=', place.id)
            .executeTakeFirstOrThrow(),
      })
    ),
  findPlace: async ({ placeId, ...scope }) => {
    const row = (await reaches(db, scope, placeId))
      ? await selectPlace(db, scope)
          .where('id', '=', placeId)
          .executeTakeFirst()
      : undefined;

    return row === undefined ? undefined : placeOf(row);
  },
  listPlaces: async scope =>
    (await reaches(db, scope))
      ? (
          await selectPlace(db, scope).orderBy('id').limit(MAX_PLACES).execute()
        ).map(placeOf)
      : [],
});

/** A subquery of one column of Place ids. */
type PlaceIds = SelectQueryBuilder<
  Database,
  'place' | 'placeName',
  Record<string, PlaceId>
>;

/** The Place ids of the first `MAX_PLACES` Places by id, as in `listPlaces`. */
const firstPlaceIds = (db: Db, { treeId }: TreeScope): PlaceIds =>
  db
    .selectFrom('place')
    .where('treeId', '=', treeId)
    .select('id')
    .orderBy('id')
    .limit(MAX_PLACES);

/**
 * The Place ids of one page of Place names: at most `PAGE_SIZE` Places that have a name, after
 * `after`. `place_name_place_idx` serves it.
 */
const namedPlaceIds = (
  db: Db,
  { treeId }: TreeScope,
  after: string | undefined
): PlaceIds =>
  db
    .selectFrom('placeName')
    .where('treeId', '=', treeId)
    .$if(after !== undefined, query =>
      query.where('placeId', '>', after as PlaceId)
    )
    .select('placeId')
    .distinct()
    .orderBy('placeId')
    .limit(PAGE_SIZE);

/**
 * The names of each Place in `placeIds` that has one, each list with the Place `version`. One
 * statement reads both, so a save that sends the `version` conflicts if the names changed after
 * the read.
 */
const readPlaceNames = async (
  db: Db,
  scope: TreeScope,
  placeIds: PlaceIds
): Promise<PlaceNames[]> => {
  const rows = await selectPlaceNames(db, scope)
    .innerJoin('place', join =>
      join
        .onRef('place.treeId', '=', 'placeName.treeId')
        .onRef('place.id', '=', 'placeName.placeId')
    )
    .select('place.version as placeVersion')
    .where('placeName.placeId', 'in', placeIds)
    .execute();
  const grouped = new Map<PlaceId, PlaceNames>();

  for (const row of rows) {
    const own = grouped.get(row.placeId) ?? {
      names: [],
      placeId: row.placeId,
      version: row.placeVersion,
    };

    grouped.set(row.placeId, {
      ...own,
      names: [...own.names, placeNameOf(row)],
    });
  }

  return [...grouped.values()];
};

/**
 * The names of one Place with its `version`. One statement reads both, so a save that sends the
 * `version` conflicts if the names changed after the read. The left join keeps a Place with no name:
 * its one row has no name.
 */
const readPlaceNamesOf = async (
  db: Db,
  scope: TreeScope,
  placeId: PlaceId
): Promise<PlaceNames | undefined> => {
  const rows = await db
    .selectFrom('place')
    .leftJoin('placeName', join =>
      join
        .onRef('placeName.treeId', '=', 'place.treeId')
        .onRef('placeName.placeId', '=', 'place.id')
    )
    .where('place.treeId', '=', scope.treeId)
    .where('place.id', '=', placeId)
    .select('place.version as placeVersion')
    .selectAll('placeName')
    .orderBy(sql`place_name.from_valid_from asc nulls first`)
    .orderBy(sql`place_name.name collate "C"`)
    .orderBy(sql`place_name.to_valid_to asc nulls last`)
    .execute();

  return rows.length === 0
    ? undefined
    : {
        names: rows.flatMap(row =>
          row.name === null
            ? []
            : [placeNameOf(row as Selectable<Database['placeName']>)]
        ),
        placeId,
        version: rows[0].placeVersion,
      };
};

const placeNameStore = (
  db: Db
): Pick<
  TreeStore,
  'findPlaceNames' | 'listPlaceNames' | 'pagePlaceNames' | 'replacePlaceNames'
> => ({
  findPlaceNames: async ({ placeId, ...scope }) =>
    (await reaches(db, scope, placeId))
      ? readPlaceNamesOf(db, scope, placeId)
      : undefined,
  listPlaceNames: async scope =>
    (await reaches(db, scope))
      ? readPlaceNames(db, scope, firstPlaceIds(db, scope))
      : [],
  pagePlaceNames: async ({ after, ...scope }) =>
    (await reaches(db, scope, ...afterIds(after)))
      ? readPlaceNames(db, scope, namedPlaceIds(db, scope, after))
      : [],
  replacePlaceNames: ({ names, placeId, version, ...scope }) =>
    db.transaction().execute(async trx => {
      // The update runs first, so a stale version or a missing Place changes nothing.
      const raised = await updated(trx, scope, {
        exists: () =>
          selectPlace(trx, scope)
            .where('id', '=', placeId)
            .select('id')
            .executeTakeFirst(),
        ids: [placeId],
        map: placeOf,
        update: () =>
          trx
            .updateTable('place')
            .set({ updatedAt: sql`now()`, version: sql`version + 1` })
            .where('treeId', '=', scope.treeId)
            .where('id', '=', placeId)
            .where('version', '=', version)
            .returningAll()
            .executeTakeFirst(),
        version,
      });

      return raised.ok
        ? ok({
            ...raised.value,
            names: await writePlaceNames(trx, scope, raised.value.id, names),
          })
        : raised;
    }),
});

const placeUpdate = (db: Db): Pick<TreeStore, 'updatePlace'> => ({
  updatePlace: ({ place, version, ...scope }) =>
    updated(db, scope, {
      exists: () =>
        selectPlace(db, scope)
          .where('id', '=', place.id)
          .select('id')
          .executeTakeFirst(),
      ids: [place.id],
      map: placeOf,
      update: () =>
        db
          .updateTable('place')
          .set({
            ...placeFieldsOf(place),
            updatedAt: sql`now()`,
            version: sql`version + 1`,
          })
          .where('treeId', '=', scope.treeId)
          .where('id', '=', place.id)
          .where('version', '=', version)
          .returningAll()
          .executeTakeFirst(),
      version,
    }),
});

const relationshipStore = (
  db: Db
): Pick<
  TreeStore,
  'addRelationship' | 'findRelationship' | 'listRelationships'
> => ({
  addRelationship: async ({ relationship, ...scope }) => {
    const ends = endsOf(relationship);

    return savedOrNotFound(
      await added(db, scope, {
        check: () => bothInTree(db, scope, ends),
        ids: [relationship.id, ...ends],
        insert: () =>
          db
            .insertInto('relationship')
            .values({
              ...relationshipFieldsOf(relationship),
              id: relationship.id,
              personA: ends[0],
              personB: ends[1],
              treeId: scope.treeId,
              type: relationship.type,
            })
            .onConflict(conflict =>
              conflict.columns(['treeId', 'id']).doNothing()
            )
            .execute(),
        map: relationshipOf,
        read: () =>
          selectRelationship(db, scope)
            .where('id', '=', relationship.id)
            .executeTakeFirstOrThrow(),
      })
    );
  },
  findRelationship: async ({ relationshipId, ...scope }) => {
    const row = (await reaches(db, scope, relationshipId))
      ? await selectRelationship(db, scope)
          .where('id', '=', relationshipId)
          .executeTakeFirst()
      : undefined;

    return row === undefined ? undefined : relationshipOf(row);
  },
  listRelationships: async scope =>
    (await reaches(db, scope))
      ? (
          await selectRelationship(db, scope)
            .orderBy('id')
            .limit(MAX_RELATIONSHIPS)
            .execute()
        ).map(relationshipOf)
      : [],
});

const relationshipUpdate = (db: Db): Pick<TreeStore, 'updateRelationship'> => ({
  updateRelationship: ({ relationship, version, ...scope }) => {
    const ends = endsOf(relationship);
    // The row matches by Tree, id, type and both Persons: an update never changes them.
    const key = {
      id: relationship.id,
      personA: ends[0],
      personB: ends[1],
      treeId: scope.treeId,
      type: relationship.type,
    };

    return updated(db, scope, {
      exists: () =>
        selectRelationship(db, scope)
          .where(eb => eb.and(key))
          .select('id')
          .executeTakeFirst(),
      ids: [relationship.id, ...ends],
      map: relationshipOf,
      update: () =>
        db
          .updateTable('relationship')
          .set({
            ...relationshipFieldsOf(relationship),
            updatedAt: sql`now()`,
            version: sql`version + 1`,
          })
          .where(eb => eb.and(key))
          .where('version', '=', version)
          .returningAll()
          .executeTakeFirst(),
      version,
    });
  },
});

const savePin = async (
  db: Db,
  scope: TreeScope,
  pin: PinInput
): Promise<Result<Pin, 'not-found'>> =>
  savedOrNotFound(
    await added(db, scope, {
      check: () => pinnable(db, scope, pin),
      ids: pinIds(pin),
      insert: () =>
        db
          .insertInto('pin')
          .values({
            ...pinFieldsOf(pin),
            id: pin.id,
            treeId: scope.treeId,
          })
          .onConflict(conflict =>
            conflict.columns(['treeId', 'id']).doNothing()
          )
          .execute(),
      map: pinOf,
      read: () =>
        selectPin(db, scope).where('id', '=', pin.id).executeTakeFirstOrThrow(),
    })
  );

const pinStore = (
  db: Db
): Pick<TreeStore, 'addPin' | 'addPinAt' | 'findPin'> => ({
  addPin: async ({ name, pin, ...scope }) =>
    name === undefined || pin.placeId === undefined
      ? savePin(db, scope, pin)
      : namedPin(db, scope, { name, placeId: pin.placeId }, trx =>
          savePin(trx, scope, pin)
        ),
  addPinAt: ({ name, pin, place, ...scope }) =>
    placedPin(db, scope, { name, place }, trx =>
      savePin(trx, scope, { ...pin, placeId: place.id })
    ),
  findPin: async ({ pinId, ...scope }) => {
    const row = (await reaches(db, scope, pinId))
      ? await selectPin(db, scope).where('id', '=', pinId).executeTakeFirst()
      : undefined;

    return row === undefined ? undefined : pinOf(row);
  },
});

const pinLists = (
  db: Db
): Pick<TreeStore, 'listPersonPins' | 'listPins' | 'listPinsOn'> => ({
  listPersonPins: async ({ personId, ...scope }) =>
    (await reaches(db, scope))
      ? (
          await selectSpanned(db, scope)
            .where('pin.personId', '=', personId)
            .execute()
        ).map(spannedPinOf)
      : [],
  listPins: async scope =>
    (await reaches(db, scope))
      ? (await selectSpanned(db, scope).execute()).map(spannedPinOf)
      : [],
  // The clip is in SQL so `limit` caps the current Pins. A null birth or death clips nothing, as in
  // `spanOf`. The plain date bounds let Postgres use `pin_date_idx`.
  listPinsOn: async ({ day, ...scope }) =>
    (await reaches(db, scope))
      ? (
          await selectSpanned(db, scope)
            .where('pin.dateValidFrom', '<=', day)
            .where('pin.dateValidTo', '>', day)
            .where(
              sql<boolean>`greatest(pin.date_valid_from, person.birth_valid_from) <= ${day}`
            )
            .where(
              sql<boolean>`${day} < least(pin.date_valid_to, person.death_valid_to)`
            )
            .execute()
        ).map(row => pinOf(row))
      : [],
});

const replacePin = (
  db: Db,
  scope: TreeScope,
  pin: PinInput,
  version: number
): Promise<Result<Pin, 'conflict' | 'not-found'>> =>
  updated(db, scope, {
    check: () => pinnable(db, scope, pin),
    exists: () =>
      selectPin(db, scope)
        .where('id', '=', pin.id)
        .select('id')
        .executeTakeFirst(),
    ids: pinIds(pin),
    map: pinOf,
    update: () =>
      db
        .updateTable('pin')
        .set({
          ...pinFieldsOf(pin),
          updatedAt: sql`now()`,
          version: sql`version + 1`,
        })
        .where('treeId', '=', scope.treeId)
        .where('id', '=', pin.id)
        .where('version', '=', version)
        .returningAll()
        .executeTakeFirst(),
    version,
  });

const pinUpdate = (db: Db): Pick<TreeStore, 'updatePin' | 'updatePinAt'> => ({
  updatePin: ({ name, pin, version, ...scope }) =>
    name === undefined || pin.placeId === undefined
      ? replacePin(db, scope, pin, version)
      : namedPin(db, scope, { name, placeId: pin.placeId }, trx =>
          replacePin(trx, scope, pin, version)
        ),
  updatePinAt: ({ name, pin, place, version, ...scope }) =>
    placedPin(db, scope, { name, place }, trx =>
      replacePin(trx, scope, { ...pin, placeId: place.id }, version)
    ),
});

/**
 * A TreeStore over Postgres. The ids are branded, but a cast can hold anything and Postgres
 * throws on a malformed `uuid`, so a read given an id that isn't a UUID finds nothing, as in memory.
 */
export const databaseStore = (db: Db): TreeStore => ({
  ...accountStore(db),
  ...personStore(db),
  ...personUpdate(db),
  ...pageStore(db),
  ...pinLists(db),
  ...pinStore(db),
  ...pinUpdate(db),
  ...placeNameStore(db),
  ...placeStore(db),
  ...placeUpdate(db),
  ...relationshipStore(db),
  ...relationshipUpdate(db),
});
