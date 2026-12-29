import type { Insertable, Selectable, SelectQueryBuilder } from 'kysely';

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
import { spanOf } from '#ks/lib/domain/pins/span.mts';
import { endsOf } from '#ks/lib/domain/relationships/rules.mts';
import { err, ok } from '#ks/lib/domain/result/result.mts';
import { capitalised } from '#ks/lib/domain/text/capitalised.mts';
import {
  MAX_LISTED,
  MAX_PINS,
  MAX_PLACES,
  MAX_RELATIONSHIPS,
  PAGE_SIZE,
} from '#ks/server/trees/caps.mts';
import { savedOrNotFound } from '#ks/server/trees/saved.mts';
import { isVersion } from '#ks/server/trees/version.mts';

type Db = ReturnType<typeof createDb>;

/** How the rows of one table become its entity, and an input its columns. */
type Kind<T extends Table, Input, Entity> = {
  /** The columns a save writes, apart from the Tree id and the id. */
  fields: (input: Input) => Omit<Insertable<Database[T]>, 'id' | 'treeId'>;
  map: (row: Row<T>) => Entity;
  table: T;
};

type Row<T extends Table> = Selectable<Database[T]>;

/** The tables whose rows have the key `(tree_id, id)` and a `version`. */
type Table = 'person' | 'pin' | 'place' | 'relationship';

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
    }).map(([key, value]) => [`${prefix}${capitalised(key)}`, value])
  ) as FuzzyDateColumnsOf<Prefix>;

/** The FuzzyDate from stored parts under `key`, or no key for no date. */
const known = <Key extends string>(
  key: Key,
  qualifier: FuzzyDateColumnsOf<'x'>['xQualifier'],
  date1: null | string,
  date2: null | string
): Partial<Record<Key, FuzzyDate>> =>
  qualifier === null || date1 === null
    ? {}
    : ({
        [key]: fuzzyDateOf(qualifier, date1, date2 ?? undefined),
      } as Record<Key, FuzzyDate>);

/** The fields of a Person that a column of the same name holds. */
const personColumns = ({
  deceased,
  givenNames,
  maidenName,
  notes,
  sex,
  surname,
  variants,
}: Omit<PersonInput, 'birth' | 'death' | 'id'>) => ({
  deceased,
  givenNames,
  maidenName,
  notes,
  sex,
  surname,
  variants,
});

/** The birth and death of a row with the columns of a Person. A date that is not known has no key. */
const lifeOf = (
  row: Pick<
    Row<'person'>,
    | 'birthDate1'
    | 'birthDate2'
    | 'birthQualifier'
    | 'deathDate1'
    | 'deathDate2'
    | 'deathQualifier'
  >
) => ({
  ...known('birth', row.birthQualifier, row.birthDate1, row.birthDate2),
  ...known('death', row.deathQualifier, row.deathDate1, row.deathDate2),
});

const PERSON: Kind<'person', PersonInput, Person> = {
  fields: person => ({
    ...dateColumns('birth', person.birth),
    ...dateColumns('death', person.death),
    ...personColumns(person),
  }),
  map: row => ({
    ...lifeOf(row),
    ...personColumns(row),
    id: row.id,
    version: row.version,
  }),
  table: 'person',
};

const relationshipFieldsOf = (relationship: RelationshipInput) => {
  const [personA, personB] = endsOf(relationship);
  const spouse = relationship.type === 'spouse' ? relationship : undefined;

  return {
    ...dateColumns('start', spouse?.marriage),
    ...dateColumns('end', spouse?.divorce),
    personA,
    personB,
    subtype: relationship.type === 'parent' ? relationship.subtype : null,
    type: relationship.type,
  };
};

const RELATIONSHIP: Kind<'relationship', RelationshipInput, Relationship> = {
  fields: relationshipFieldsOf,
  map: row =>
    row.type === 'parent'
      ? {
          childId: row.personB,
          id: row.id,
          parentId: row.personA,
          subtype: row.subtype!,
          type: 'parent',
          version: row.version,
        }
      : {
          ...known('divorce', row.endQualifier, row.endDate1, row.endDate2),
          id: row.id,
          ...known(
            'marriage',
            row.startQualifier,
            row.startDate1,
            row.startDate2
          ),
          personAId: row.personA,
          personBId: row.personB,
          type: 'spouse',
          version: row.version,
        },
  table: 'relationship',
};

const placeFieldsOf = ({ latitude, longitude, precision }: PlaceInput) => ({
  latitude,
  longitude,
  precision,
});

const PLACE: Kind<'place', PlaceInput, Place> = {
  fields: placeFieldsOf,
  map: row => ({ ...placeFieldsOf(row), id: row.id, version: row.version }),
  table: 'place',
};

/**
 * The Tree's rows of `table`. Kysely types no query for a generic table, so the query has the type
 * of one table with an `id`, and `T` gives the type of its rows.
 */
const rowsOf = <T extends Table>(
  db: Db,
  { treeId }: TreeScope,
  table: T
): SelectQueryBuilder<Database, 'person', Row<T>> =>
  db
    .selectFrom(table as 'person')
    .selectAll()
    .where('treeId', '=', treeId) as unknown as SelectQueryBuilder<
    Database,
    'person',
    Row<T>
  >;

/** The id type of each table, such as PlaceId for `place`. */
type Ids = {
  [T in Table]: Row<T> extends { id: infer Id } ? Id : never;
};

/** What finds one row in its Tree: the id, and the columns that no update of the table changes. */
type RowKey<T extends Table> = { fixed?: Partial<Row<T>>; id: Ids[T] };

/** The filter of a key, typed as in `rowsOf`. */
const keyOf = <T extends Table>({ fixed, id }: RowKey<T>) =>
  ({ ...fixed, id }) as unknown as { id: PersonId };

/** Whether the Tree holds a row of `table` with the columns of `key`. */
const holds = async <T extends Table>(
  db: Db,
  { treeId }: TreeScope,
  table: T,
  key: RowKey<T>
): Promise<boolean> =>
  (await db
    .selectFrom(table as 'person')
    .where('treeId', '=', treeId)
    .where(eb => eb.and(keyOf(key)))
    .select('id')
    .executeTakeFirst()) !== undefined;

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

const placeNameOf = (row: Selectable<Database['placeName']>): PlaceName => ({
  ...known('from', row.fromQualifier, row.fromDate1, row.fromDate2),
  name: row.name,
  ...known('to', row.toQualifier, row.toDate1, row.toDate2),
});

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

const PIN: Kind<'pin', PinInput, Pin> = {
  fields: pinFieldsOf,
  map: pinOf,
  table: 'pin',
};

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

  return { ...pin, span: spanOf(pin.date, lifeOf(row)) };
};

/** Whether the Tree holds the Person of `pin`, and its Place if it has one. */
const pinnable = async (
  db: Db,
  scope: TreeScope,
  { personId, placeId }: PinInput
): Promise<boolean> =>
  (await holds(db, scope, 'person', { id: personId })) &&
  (placeId === undefined || holds(db, scope, 'place', { id: placeId }));

/** What a save of `pin` checks first: the ids that it refers to, then the rows. */
const pinChecks = (db: Db, scope: TreeScope, pin: PinInput): Checks => ({
  check: () => pinnable(db, scope, pin),
  ids: [pin.personId, ...(pin.placeId === undefined ? [] : [pin.placeId])],
});

/** What a write checks before it saves. */
type Checks = {
  /** An extra refusal. It runs after the ids pass. */
  check?: () => Promise<boolean>;
  /** The ids that the input refers to, apart from its own. Each must be a UUID. */
  ids?: readonly string[];
};

/** Whether the Account may access the Tree and the write passes its checks. */
const writable = async (
  db: Db,
  scope: TreeScope,
  id: string,
  { check, ids = [] }: Checks
): Promise<boolean> =>
  (await reaches(db, scope, id, ...ids)) &&
  (check === undefined || (await check()));

/**
 * The add flow that each kind shares: refuse, insert, then read the row. An insert on a saved id
 * changes nothing, so an add that repeats returns the saved row.
 */
const added = async <T extends Table, Input extends { id: Ids[T] }, Entity>(
  db: Db,
  scope: TreeScope,
  { fields, map, table }: Kind<T, Input, Entity>,
  input: Input,
  checks: Checks = {}
): Promise<Entity | undefined> => {
  if (!(await writable(db, scope, input.id, checks))) {
    return undefined;
  }

  await db
    .insertInto(table as 'person')
    .values({
      ...fields(input),
      id: input.id,
      treeId: scope.treeId,
    } as unknown as Insertable<Database['person']>)
    .onConflict(conflict => conflict.columns(['treeId', 'id']).doNothing())
    .execute();

  return map(
    await rowsOf(db, scope, table)
      .where(eb => eb.and(keyOf<T>({ id: input.id })))
      .executeTakeFirstOrThrow()
  );
};

/** The columns that each update of a row raises. */
const RAISED = {
  updatedAt: sql<Date>`now()`,
  version: sql<number>`version + 1`,
};

/**
 * The versioned update that each kind shares. It sets the columns of `set` on the row of `key`. An
 * update that matches no row reads again, which tells a missing row from a stale version.
 */
const raised = async <T extends Table, Entity>(
  db: Db,
  scope: TreeScope,
  { map, table }: Pick<Kind<T, never, Entity>, 'map' | 'table'>,
  {
    key,
    set,
    version,
    ...checks
  }: {
    key: RowKey<T>;
    set: Partial<Insertable<Database[T]>>;
    version: number;
  } & Checks
): Promise<Result<Entity, 'conflict' | 'not-found'>> => {
  if (!(await writable(db, scope, key.id, checks))) {
    return err('not-found');
  }

  // A version that is not an `int4` matches no row, as in memory, and Postgres does not throw.
  const row = isVersion(version)
    ? await db
        .updateTable(table as 'person')
        .set({ ...(set as object), ...RAISED })
        .where('treeId', '=', scope.treeId)
        .where(eb => eb.and(keyOf(key)))
        .where('version', '=', version)
        .returningAll()
        .executeTakeFirst()
    : undefined;

  if (row !== undefined) {
    return ok(map(row as unknown as Row<T>));
  }

  // Zero rows: the row is missing or differs in its key, or its version changed.
  return err((await holds(db, scope, table, key)) ? 'conflict' : 'not-found');
};

/** Replaces the columns of `input` on its row. `fixed` holds the columns that an update never changes. */
const updated = <T extends Table, Input extends { id: Ids[T] }, Entity>(
  db: Db,
  scope: TreeScope,
  kind: Kind<T, Input, Entity>,
  { input, version }: { input: Input; version: number },
  { fixed, ...checks }: Checks & Pick<RowKey<T>, 'fixed'> = {}
) =>
  raised(db, scope, kind, {
    ...checks,
    key: { fixed, id: input.id },
    set: kind.fields(input) as Partial<Insertable<Database[T]>>,
    version,
  });

/** The entity with `id`, or undefined for a missing one and a Tree the Account may not access. */
const found = async <T extends Table, Entity>(
  db: Db,
  scope: TreeScope,
  { map, table }: Pick<Kind<T, never, Entity>, 'map' | 'table'>,
  id: Ids[T]
): Promise<Entity | undefined> => {
  const row = (await reaches(db, scope, id))
    ? await rowsOf(db, scope, table)
        .where(eb => eb.and(keyOf<T>({ id })))
        .executeTakeFirst()
    : undefined;

  return row === undefined ? undefined : map(row);
};

/** The rows of `query` as entities, or none for a Tree the Account may not access. */
const listed = async <Selected, Entity>(
  db: Db,
  scope: TreeScope,
  query: { execute: () => Promise<Selected[]> },
  map: (row: Selected) => Entity
): Promise<Entity[]> =>
  (await reaches(db, scope))
    ? (await query.execute()).map(row => map(row))
    : [];

/** At most `cap` entities of a table, ordered by id. */
const listedById =
  <T extends Table, Entity>(
    db: Db,
    { map, table }: Pick<Kind<T, never, Entity>, 'map' | 'table'>,
    cap: number
  ) =>
  (scope: TreeScope): Promise<Entity[]> =>
    listed(db, scope, rowsOf(db, scope, table).orderBy('id').limit(cap), map);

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
  holds(db, scope, 'place', { id: placeId });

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
    const place = (await reaches(trx, scope, placeId))
      ? await trx
          .updateTable('place')
          .set(RAISED)
          .where('treeId', '=', scope.treeId)
          .where('id', '=', placeId)
          .returning('id')
          .executeTakeFirst()
      : undefined;

    if (place !== undefined) {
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
): Pick<
  TreeStore,
  'addPerson' | 'findPerson' | 'listPersons' | 'updatePerson'
> => ({
  addPerson: ({ person, ...scope }) => added(db, scope, PERSON, person),
  findPerson: ({ personId, ...scope }) => found(db, scope, PERSON, personId),
  // In a UTF-8 database `collate "C"` compares bytes, which is code-point order, as the memory store does.
  listPersons: scope =>
    listed(
      db,
      scope,
      rowsOf(db, scope, 'person')
        .orderBy(sql`surname collate "C"`)
        .orderBy(sql`given_names collate "C"`)
        .orderBy('id')
        .limit(MAX_LISTED),
      PERSON.map
    ),
  updatePerson: ({ person, version, ...scope }) =>
    updated(db, scope, PERSON, { input: person, version }),
});

/** The ids that `reaches` checks for a page read: `after`, if given. */
const afterIds = (after: string | undefined): string[] =>
  after === undefined ? [] : [after];

/**
 * One page of rows by id. The primary key `(tree_id, id)` serves the range scan, so a page is one
 * small query. A malformed `after` gives an empty page and never reaches Postgres.
 */
const paged = async <Selected, Out>(
  db: Db,
  scope: TreeScope,
  after: string | undefined,
  {
    idColumn = 'id',
    map,
    query,
  }: {
    /** The column to compare and order by. The Pin join has two `id` columns, so it names `pin.id`. */
    idColumn?: string;
    map: (row: Selected) => Out;
    query: SelectQueryBuilder<Database, 'person' | 'pin', Selected>;
  }
): Promise<Out[]> => {
  if (!(await reaches(db, scope, ...afterIds(after)))) {
    return [];
  }

  const rows = await query
    .$if(after !== undefined, page =>
      page.where(sql.ref(idColumn), '>', after!)
    )
    .orderBy(sql.ref(idColumn))
    .limit(PAGE_SIZE)
    .execute();

  return rows.map(row => map(row));
};

/** One page of the rows of a table. */
const kindPaged = <T extends Table, Entity>(
  db: Db,
  { after, ...scope }: { after?: string } & TreeScope,
  { map, table }: Pick<Kind<T, never, Entity>, 'map' | 'table'>
): Promise<Entity[]> =>
  paged(db, scope, after, { map, query: rowsOf(db, scope, table) });

const pageStore = (
  db: Db
): Pick<
  TreeStore,
  | 'listPlaces'
  | 'listRelationships'
  | 'pagePersons'
  | 'pagePins'
  | 'pagePlaces'
  | 'pageRelationships'
> => ({
  listPlaces: listedById(db, PLACE, MAX_PLACES),
  listRelationships: listedById(db, RELATIONSHIP, MAX_RELATIONSHIPS),
  pagePersons: input => kindPaged(db, input, PERSON),
  pagePins: ({ after, ...scope }) =>
    paged(db, scope, after, {
      idColumn: 'pin.id',
      map: spannedPinOf,
      query: joinSpanned(db, scope),
    }),
  pagePlaces: input => kindPaged(db, input, PLACE),
  pageRelationships: input => kindPaged(db, input, RELATIONSHIP),
});

const placeStore = (
  db: Db
): Pick<TreeStore, 'addPlace' | 'findPlace' | 'updatePlace'> => ({
  addPlace: async ({ place, ...scope }) =>
    savedOrNotFound(await added(db, scope, PLACE, place)),
  findPlace: ({ placeId, ...scope }) => found(db, scope, PLACE, placeId),
  updatePlace: ({ place, version, ...scope }) =>
    updated(db, scope, PLACE, { input: place, version }),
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
      const place = await raised(trx, scope, PLACE, {
        key: { id: placeId },
        set: {},
        version,
      });

      return place.ok
        ? ok({
            ...place.value,
            names: await writePlaceNames(trx, scope, place.value.id, names),
          })
        : place;
    }),
});

const relationshipStore = (
  db: Db
): Pick<
  TreeStore,
  'addRelationship' | 'findRelationship' | 'updateRelationship'
> => ({
  addRelationship: async ({ relationship, ...scope }) => {
    const ends = endsOf(relationship);

    return savedOrNotFound(
      await added(db, scope, RELATIONSHIP, relationship, {
        check: () => bothInTree(db, scope, ends),
        ids: ends,
      })
    );
  },
  findRelationship: ({ relationshipId, ...scope }) =>
    found(db, scope, RELATIONSHIP, relationshipId),
  updateRelationship: ({ relationship, version, ...scope }) => {
    const [personA, personB] = endsOf(relationship);

    return updated(
      db,
      scope,
      RELATIONSHIP,
      { input: relationship, version },
      {
        // The row matches by Tree, id, type and both Persons: an update never changes them.
        fixed: { personA, personB, type: relationship.type },
        ids: [personA, personB],
      }
    );
  },
});

const savePin = async (
  db: Db,
  scope: TreeScope,
  pin: PinInput
): Promise<Result<Pin, 'not-found'>> =>
  savedOrNotFound(await added(db, scope, PIN, pin, pinChecks(db, scope, pin)));

const replacePin = (
  db: Db,
  scope: TreeScope,
  pin: PinInput,
  version: number
): Promise<Result<Pin, 'conflict' | 'not-found'>> =>
  updated(db, scope, PIN, { input: pin, version }, pinChecks(db, scope, pin));

const pinStore = (
  db: Db
): Pick<
  TreeStore,
  'addPin' | 'addPinAt' | 'findPin' | 'updatePin' | 'updatePinAt'
> => {
  /** Runs `write` for a Pin that may name its saved Place. */
  const atSaved = <Refusal extends 'conflict' | 'not-found'>(
    scope: TreeScope,
    { name, pin }: { name?: string; pin: PinInput },
    write: (on: Db, pin: PinInput) => Promise<Result<Pin, Refusal>>
  ): Promise<Result<Pin, 'conflict' | Refusal>> =>
    name === undefined || pin.placeId === undefined
      ? write(db, pin)
      : namedPin(db, scope, { name, placeId: pin.placeId }, trx =>
          write(trx, pin)
        );

  return {
    addPin: ({ name, pin, ...scope }) =>
      atSaved(scope, { name, pin }, (on, input) => savePin(on, scope, input)),
    addPinAt: ({ name, pin, place, ...scope }) =>
      placedPin(db, scope, { name, place }, trx =>
        savePin(trx, scope, { ...pin, placeId: place.id })
      ),
    findPin: ({ pinId, ...scope }) => found(db, scope, PIN, pinId),
    updatePin: ({ name, pin, version, ...scope }) =>
      atSaved(scope, { name, pin }, (on, input) =>
        replacePin(on, scope, input, version)
      ),
    updatePinAt: ({ name, pin, place, version, ...scope }) =>
      placedPin(db, scope, { name, place }, trx =>
        replacePin(trx, scope, { ...pin, placeId: place.id }, version)
      ),
  };
};

const pinLists = (
  db: Db
): Pick<TreeStore, 'listPersonPins' | 'listPins' | 'listPinsOn'> => ({
  listPersonPins: ({ personId, ...scope }) =>
    listed(
      db,
      scope,
      selectSpanned(db, scope).where('pin.personId', '=', personId),
      spannedPinOf
    ),
  listPins: scope => listed(db, scope, selectSpanned(db, scope), spannedPinOf),
  // The clip is in SQL so `limit` caps the current Pins. A null birth or death clips nothing, as in
  // `spanOf`. The plain date bounds let Postgres use `pin_date_idx`.
  listPinsOn: ({ day, ...scope }) =>
    listed(
      db,
      scope,
      selectSpanned(db, scope)
        .where('pin.dateValidFrom', '<=', day)
        .where('pin.dateValidTo', '>', day)
        .where(
          sql<boolean>`greatest(pin.date_valid_from, person.birth_valid_from) <= ${day}`
        )
        .where(
          sql<boolean>`${day} < least(pin.date_valid_to, person.death_valid_to)`
        ),
      pinOf
    ),
});

/**
 * A TreeStore over Postgres. The ids are branded, but a cast can hold anything and Postgres
 * throws on a malformed `uuid`, so a read given an id that isn't a UUID finds nothing, as in memory.
 */
export const databaseStore = (db: Db): TreeStore => ({
  ...accountStore(db),
  ...personStore(db),
  ...pageStore(db),
  ...pinLists(db),
  ...pinStore(db),
  ...placeNameStore(db),
  ...placeStore(db),
  ...relationshipStore(db),
});
