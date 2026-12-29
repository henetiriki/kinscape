import { describe, expect, it, vi } from 'vitest';

import type {
  AccountId,
  PersonId,
  PinId,
  PlaceId,
  RelationshipId,
  TreeId,
} from '@ks/lib/domain/ids/types.ts';
import type { PersonInput } from '@ks/lib/domain/persons/types.ts';
import type { PinInput } from '@ks/lib/domain/pins/types.ts';
import type { PlaceInput, PlaceName } from '@ks/lib/domain/places/types.ts';
import type { RelationshipInput } from '@ks/lib/domain/relationships/types.ts';
import type {
  SeedAccount,
  TreeScope,
  TreeStore,
} from '@ks/lib/domain/trees/types.ts';
import type { RelationshipGroup } from '@ks/server/trees/types.ts';

import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { parseAccountId, parseTreeId } from '@ks/lib/domain/ids/ids.mts';
import {
  MAX_LISTED,
  personInputSchema,
} from '@ks/lib/domain/persons/schemas.mts';
import { MAX_PINS, pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';
import {
  MAX_PLACES,
  placeInputSchema,
  placeNamesInputSchema,
} from '@ks/lib/domain/places/schemas.mts';
import {
  MAX_RELATIONSHIPS,
  relationshipInputSchema,
} from '@ks/lib/domain/relationships/schemas.mts';
import { PAGE_SIZE } from '@ks/lib/domain/trees/page.mts';
import { isCurrentOn } from '@ks/lib/domain/validity/validity.mts';
import { memorySessions } from '@ks/server/auth/memory-sessions.mts';
import { startSession } from '@ks/server/auth/sessions.mts';
import { openTree } from '@ks/server/trees/repository.mts';

const MISSING_ACCOUNT = parseAccountId('00000000-0000-4000-8000-000000000000')!;
const MISSING_TREE = parseTreeId('00000000-0000-4000-8000-000000000000')!;
// A cast can hold a string that is not a UUID; a store still finds nothing for it.
const MALFORMED_ACCOUNT = 'not-a-uuid' as AccountId;
const MALFORMED_TREE = 'not-a-uuid' as TreeId;
const NOW = new Date('2030-01-01T00:00:00Z');
const ID_1 = '01900000-0000-7000-8000-0000000000a1' as PersonId;
const ID_2 = '01900000-0000-7000-8000-0000000000a2' as PersonId;
const ID_3 = '01900000-0000-7000-8000-0000000000a3' as PersonId;
const ID_4 = '01900000-0000-7000-8000-0000000000a4' as PersonId;
const ID_5 = '01900000-0000-7000-8000-0000000000a5';
const ID_6 = '01900000-0000-7000-8000-0000000000a6' as PersonId;
const REL_1 = '01900000-0000-7000-9000-0000000000b1';
const REL_2 = '01900000-0000-7000-9000-0000000000b2';
const REL_3 = '01900000-0000-7000-9000-0000000000b3';
const REL_4 = '01900000-0000-7000-9000-0000000000b4';

const relOf = (fields: Record<string, unknown>): RelationshipInput =>
  relationshipInputSchema.parse(fields);
const parentOf = (
  id: string,
  parentId: string,
  childId: string,
  subtype = 'biological'
) => relOf({ childId, id, parentId, subtype, type: 'parent' });
const spouseOf = (
  id: string,
  personAId: string,
  personBId: string,
  dates: Record<string, unknown> = {}
) => relOf({ id, personAId, personBId, type: 'spouse', ...dates });

/** A synthetic Person as a client's text parses: the schema fills what `fields` omits. */
const personOf = (id: string, fields: Record<string, unknown>): PersonInput =>
  personInputSchema.parse({ ...fields, id });
const PLACE_1 = '01900000-0000-7000-a000-0000000000c1' as PlaceId;
const PLACE_2 = '01900000-0000-7000-a000-0000000000c2' as PlaceId;
const PLACE_3 = '01900000-0000-7000-a000-0000000000c3' as PlaceId;
const PLACE_4 = '01900000-0000-7000-a000-0000000000c4' as PlaceId;

const LATITUDE = -33.9;

/** A synthetic Place as a client's text parses: the schema fills what `fields` omits. */
const placeOf = (id: string, fields: Record<string, unknown>): PlaceInput =>
  placeInputSchema.parse({
    latitude: LATITUDE,
    longitude: 18.4,
    ...fields,
    id,
  });

// A cast skips the schema, which refuses this id.
const BAD_PLACE = {
  ...placeOf(PLACE_4, {}),
  id: 'not-a-uuid' as PlaceId,
};

const PIN_1 = '01900000-0000-7000-b000-0000000000d1' as PinId;
const PIN_2 = '01900000-0000-7000-b000-0000000000d2' as PinId;
const PIN_3 = '01900000-0000-7000-b000-0000000000d3' as PinId;

/** A synthetic Pin as a client's text parses: the schema fills what `fields` omits. */
const pinOf = (id: string, fields: Record<string, unknown> = {}): PinInput =>
  pinInputSchema.parse({
    date: '1850',
    eventType: 'residence',
    personId: ID_1,
    placeId: PLACE_1,
    ...fields,
    id,
  });

/** A Pin with no Place (PIN-10): no `placeId` key. */
const unplacedPinOf = (
  id: string,
  fields: Record<string, unknown> = {}
): PinInput =>
  Object.fromEntries(
    Object.entries(pinOf(id, fields)).filter(([key]) => key !== 'placeId')
  ) as PinInput;

export const NOT_FOUND = { error: 'not-found', ok: false } as const;
const CONFLICT = { error: 'conflict', ok: false };
const NO_TREE: SeedAccount = {
  id: parseAccountId('00000000-0000-4000-8000-0000000000a1')!,
  issuer: 'test',
  subject: 'no-tree',
  trees: [],
};

/** Adds an Account with one Tree. Throws if the store refuses. */
const addTree = async (store: TreeStore, subject: string, treeName: string) => {
  const added = await store.addAccount({ issuer: 'test', subject, treeName });

  if (!added.ok) {
    throw new Error('setup failed');
  }

  return added.value;
};

const oneTree = (store: TreeStore) => addTree(store, 'a', 'Tree A');

/** Trees A and B, each of its own Account. `cross` is Account B asking for Tree A. */
const twoTrees = async (store: TreeStore) => {
  const a = await oneTree(store);
  const b = await addTree(store, 'b', 'Tree B');

  return { a, b, cross: { accountId: b.accountId, treeId: a.treeId } };
};

/** The ids that a client can send and no UUID matches: an Account or a Tree that is not a UUID. */
const malformedScopes = (a: TreeScope) => ({
  bad: { accountId: MALFORMED_ACCOUNT, treeId: a.treeId },
  badTree: { accountId: a.accountId, treeId: MALFORMED_TREE },
});

/** Saves a Place for each id. */
const addPlaces = async (store: TreeStore, scope: TreeScope, ids: string[]) => {
  for (const id of ids) {
    await store.addPlace({ ...scope, place: placeOf(id, {}) });
  }
};

/** Two Trees; Tree A holds Place 1. */
const withPlace = async (store: TreeStore) => {
  const trees = await twoTrees(store);

  await addPlaces(store, trees.a, [PLACE_1]);

  return trees;
};

/** Two Trees; Tree A holds Persons 1 to 3 and Tree B holds Person 4. */
const withPersons = async (store: TreeStore) => {
  const trees = await twoTrees(store);

  for (const id of [ID_1, ID_2, ID_3]) {
    await store.addPerson({ ...trees.a, person: personOf(id, {}) });
  }

  await store.addPerson({ ...trees.b, person: personOf(ID_4, {}) });

  return trees;
};

const findPin1 = (store: TreeStore, scope: TreeScope) =>
  store.findPin({ ...scope, pinId: PIN_1 });

/** Pins Persons 1 to 3 to Place 1, one Pin each. Returns each save. */
const pinThree = async (store: TreeStore, a: TreeScope) => {
  const saved = [];

  for (const [pinId, personId] of [
    [PIN_1, ID_1],
    [PIN_2, ID_2],
    [PIN_3, ID_3],
  ]) {
    saved.push(await store.addPin({ ...a, pin: pinOf(pinId, { personId }) }));
  }

  return saved;
};

/** `addPinAt` refuses a Pin for Person 4, who is in the other Tree. */
const expectPinAtRefused = async (
  store: TreeStore,
  a: TreeScope,
  place: PlaceInput
) => {
  await expectNotFound(
    store.addPinAt({
      ...a,
      pin: pinOf(PIN_1, { personId: ID_4 }),
      place,
    })
  );
};

/** A saved row at `version`. */
const rowAt = <Row extends object>(row: Row, version: number) => ({
  ...row,
  version,
});

/** What a write returns for a row that it saves at `version`. */
const savedAt = <Row extends object>(row: Row, version: number) => ({
  ok: true,
  value: rowAt(row, version),
});

/** The scopes that may not open Tree A: another Account, a missing Account and a missing Tree. */
const refusedScopes = ({ a, cross }: { a: TreeScope; cross: TreeScope }) => [
  cross,
  { ...a, accountId: MISSING_ACCOUNT },
  { ...a, treeId: MISSING_TREE },
];

/** The write gives `not-found`. */
export const expectNotFound = async (write: Promise<unknown>) => {
  expect(await write).toEqual(NOT_FOUND);
};

/** The write gives `conflict`. */
const expectConflict = async (write: Promise<unknown>) => {
  expect(await write).toEqual(CONFLICT);
};

/** A read that may not see a row gives what the read of a missing row gives. */
const expectSameRead = async (
  refused: Promise<unknown>,
  missing: Promise<unknown>
) => {
  expect(await refused).toEqual(await missing);
};

/** The rows have these ids, in this order. */
const expectIds = (rows: { id: string }[], ids: string[]) => {
  expect(rows.map(row => row.id)).toEqual(ids);
};

/** Each read gives no row in each scope. */
const expectNoRows = async (
  store: TreeStore,
  reads: readonly (
    | 'listPersons'
    | 'listPins'
    | 'listPlaceNames'
    | 'listPlaces'
    | 'listRelationships'
    | 'pagePersons'
    | 'pagePins'
    | 'pagePlaceNames'
    | 'pagePlaces'
    | 'pageRelationships'
  )[],
  scopes: ({ after?: never } & TreeScope)[]
) => {
  for (const scope of scopes) {
    for (const read of reads) {
      expect(await store[read](scope), read).toEqual([]);
    }
  }
};

/** The first `count` ids of a sequence. */
const idsUpTo = (count: number, idOf: (n: number) => string) =>
  Array.from({ length: count }, (_, n) => idOf(n));

/** A capped list holds the first `max` ids in order. */
const expectCapped = (
  rows: { id: string }[],
  max: number,
  idOf: (n: number) => string
) => {
  expect(rows).toHaveLength(max);
  expect(rows[0].id).toBe(idOf(0));
  expect(rows[max - 1].id).toBe(idOf(max - 1));
};

/** The suite every TreeStore adapter passes (NFR-09, NFR-10). Data is synthetic. */
export const runTreeStoreContract = (
  name: string,
  open: (
    seed: SeedAccount[]
  ) => Promise<{ close: () => Promise<void>; store: TreeStore }>
) => {
  describe(`${name} TreeStore contract`, () => {
    const withStore = async (
      test: (store: TreeStore) => Promise<void>,
      seed: SeedAccount[] = []
    ): Promise<void> => {
      const { close, store } = await open(seed);

      try {
        await test(store);
      } finally {
        await close();
      }
    };

    /** Defines a test that starts from what `setup` puts in a new store. */
    const itWith =
      <Setup>(setup: (store: TreeStore) => Promise<Setup>) =>
      (
        title: string,
        test: (store: TreeStore, rows: Setup) => Promise<void>,
        timeout?: number
      ) => {
        it(
          title,
          async () => {
            await withStore(async store => test(store, await setup(store)));

            // Lint does not see that a definer makes a test, so a test with no assertion fails here.
            expect(expect.getState().assertionCalls).toBeGreaterThan(0);
          },
          timeout
        );
      };
    const itTwoTrees = itWith(twoTrees);
    const itPersons = itWith(withPersons);
    const itPlace = itWith(withPlace);

    /** An update with a version that is no positive integer that fits a column gives `conflict`. */
    const itConflictsOnBadVersion = (
      setup: (store: TreeStore) => Promise<{ a: TreeScope }>,
      write: (
        store: TreeStore,
        a: TreeScope,
        version: number
      ) => Promise<unknown>
    ) => {
      it.each([0, 1.5, Number.NaN, 2 ** 31, -1])(
        'gives conflict for the version %s',
        async version => {
          await withStore(async store => {
            const { a } = await setup(store);

            expect(await write(store, a, version)).toEqual(CONFLICT);
          });
        }
      );
    };

    // NFR-09
    it('gives an Account its Tree', async () => {
      await withStore(async store => {
        const added = await store.addAccount({
          issuer: 'test',
          subject: 'a',
          treeName: 'Tree A',
        });

        expect(added.ok).toBe(true);

        if (!added.ok) {
          return;
        }

        expect(await store.findTree(added.value)).toEqual({
          id: added.value.treeId,
          name: 'Tree A',
        });
      });
    });

    // NFR-09
    itTwoTrees(
      'treats another Account’s Tree as a Tree that does not exist',
      async (store, { a, b }) => {
        const cross = await store.findTree({
          accountId: b.accountId,
          treeId: a.treeId,
        });
        const missing = await store.findTree({
          accountId: b.accountId,
          treeId: MISSING_TREE,
        });

        expect(cross).toBeUndefined();
        expect(cross).toEqual(missing);
        expect(
          await store.findTree({
            accountId: MISSING_ACCOUNT,
            treeId: a.treeId,
          })
        ).toBeUndefined();
      }
    );

    // NFR-09
    it('refuses an identity that already has an Account', async () => {
      await withStore(async store => {
        const input = { issuer: 'test', subject: 'a', treeName: 'Tree A' };
        const first = await store.addAccount(input);
        const second = await store.addAccount({ ...input, treeName: 'Other' });

        if (!first.ok) {
          throw new Error('setup failed');
        }

        expect(second).toEqual({ error: 'exists', ok: false });
        expect(await store.findTree(first.value)).toEqual({
          id: first.value.treeId,
          name: 'Tree A',
        });
      });
    });

    // NFR-03
    it('finds an Account by issuer and subject', async () => {
      await withStore(async store => {
        const added = await oneTree(store);

        expect(await store.findAccount('test', 'a')).toEqual({
          id: added.accountId,
        });
        expect(await store.findAccount('other', 'a')).toBeUndefined();
        expect(await store.findAccount('test', 'b')).toBeUndefined();
      });
    });

    // NFR-03
    itTwoTrees(
      'finds only the Trees of the Account asked about',
      async (store, { a, b }) => {
        expect(await store.findTrees(a.accountId)).toEqual([
          { id: a.treeId, name: 'Tree A' },
        ]);
        expect(await store.findTrees(b.accountId)).toEqual([
          { id: b.treeId, name: 'Tree B' },
        ]);
        expect(await store.findTrees(MISSING_ACCOUNT)).toEqual([]);
      }
    );

    // NFR-03
    it('treats an id that is not a UUID as one that matches nothing', async () => {
      await withStore(async store => {
        const added = await oneTree(store);

        expect(await store.findTrees(MALFORMED_ACCOUNT)).toEqual([]);
        expect(
          await store.findTree({
            accountId: MALFORMED_ACCOUNT,
            treeId: added.treeId,
          })
        ).toBeUndefined();
        expect(
          await store.findTree({
            accountId: added.accountId,
            treeId: MALFORMED_TREE,
          })
        ).toBeUndefined();
      });
    });

    // NFR-03
    it('gives an Account with no Tree an empty list', async () => {
      await withStore(
        async store => {
          const found = await store.findAccount(
            NO_TREE.issuer,
            NO_TREE.subject
          );

          expect(found).toEqual({ id: NO_TREE.id });
          expect(await store.findTrees(NO_TREE.id)).toEqual([]);
        },
        [NO_TREE]
      );
    });

    // NFR-09
    it('lets the same subject sign in under another issuer', async () => {
      await withStore(async store => {
        const one = await store.addAccount({
          issuer: 'one',
          subject: 'a',
          treeName: 'Tree',
        });
        const two = await store.addAccount({
          issuer: 'two',
          subject: 'a',
          treeName: 'Tree',
        });

        expect(one.ok && two.ok).toBe(true);
      });
    });

    /** Every id of a read, page by page, until a page is empty. */
    const readAll = async <Id extends string>(
      page: (after?: Id) => Promise<{ id: Id }[]>
    ): Promise<Id[]> => {
      const ids: Id[] = [];

      for (let rows = await page(); rows.length > 0;) {
        ids.push(...rows.map(row => row.id));
        rows = await page(ids.at(-1));
      }

      return ids;
    };

    /** The first page is full, and the pages together give each id once. */
    const expectPaged = async <Id extends string>(
      page: (after?: Id) => Promise<{ id: Id }[]>,
      ids: string[]
    ) => {
      expect(await page()).toHaveLength(PAGE_SIZE);
      expect(await readAll(page)).toEqual(ids);
    };

    describe('persons', () => {
      // PPL-01
      itTwoTrees(
        'reads back every field of a Person born ABT 1850',
        async (store, { a }) => {
          const person = personOf(ID_1, {
            birth: 'ABT 1850',
            death: 'BET 1900 AND MAR 1910',
            deceased: true,
            givenNames: 'Ana',
            maidenName: 'Dube',
            notes: 'Synthetic.',
            sex: 'F',
            surname: 'Test',
            variants: ['Anna', 'Ana'],
          });

          const saved = rowAt(person, 1);

          expect(person.birth?.qualifier).toBe('ABT');
          expect(await store.addPerson({ ...a, person })).toEqual(saved);
          expect(await store.findPerson({ ...a, personId: ID_1 })).toEqual(
            saved
          );
          expect(await store.listPersons(a)).toEqual([
            { ...person, version: 1 },
          ]);
        }
      );

      // PPL-01
      itTwoTrees(
        'saves a Person with no sex as unknown',
        async (store, { a }) => {
          const saved = await store.addPerson({
            ...a,
            person: personOf(ID_1, {}),
          });

          expect(saved?.sex).toBe('U');
          expect(saved?.birth).toBeUndefined();
        }
      );

      // PPL-01
      itTwoTrees(
        'leaves out the dates that a Person does not have',
        async (store, { a }) => {
          await store.addPerson({ ...a, person: personOf(ID_1, {}) });
          await store.addPerson({
            ...a,
            person: personOf(ID_2, { birth: '1850' }),
          });
          await store.addPerson({
            ...a,
            person: personOf(ID_3, { death: '1900' }),
          });

          const [none, born, died] = await Promise.all(
            [ID_1, ID_2, ID_3].map(personId =>
              store.findPerson({ ...a, personId })
            )
          );

          expect([none, born, died].map(row => 'birth' in row!)).toEqual([
            false,
            true,
            false,
          ]);
          expect([none, born, died].map(row => 'death' in row!)).toEqual([
            false,
            false,
            true,
          ]);
        }
      );

      // NFR-09
      itTwoTrees(
        'gives Account B the result of a Person that does not exist',
        async (store, { a, cross }) => {
          await store.addPerson({ ...a, person: personOf(ID_1, {}) });

          const missing = { ...a, personId: ID_2 };

          await expectSameRead(
            store.findPerson({ ...cross, personId: ID_1 }),
            store.findPerson(missing)
          );
          expect(await store.listPersons(cross)).toEqual([]);
          expect(
            await store.addPerson({ ...cross, person: personOf(ID_2, {}) })
          ).toBeUndefined();
          await expectNotFound(
            store.updatePerson({
              ...cross,
              person: personOf(ID_1, { surname: 'Taken' }),
              version: 1,
            })
          );
          expect(await store.listPersons(a)).toHaveLength(1);
          expect(
            (await store.findPerson({ ...a, personId: ID_1 }))?.surname
          ).toBe('');
        }
      );

      // NFR-09
      itTwoTrees(
        'keeps the same id apart in two Trees',
        async (store, { a, b }) => {
          await store.addPerson({
            ...a,
            person: personOf(ID_1, { surname: 'One' }),
          });
          await store.addPerson({
            ...b,
            person: personOf(ID_1, { surname: 'Two' }),
          });

          expect(
            (await store.findPerson({ ...a, personId: ID_1 }))?.surname
          ).toBe('One');
          expect(
            (await store.findPerson({ ...b, personId: ID_1 }))?.surname
          ).toBe('Two');
        }
      );

      // NFR-09
      itTwoTrees(
        'ignores a repeated create with the same id',
        async (store, { a }) => {
          const first = await store.addPerson({
            ...a,
            person: personOf(ID_1, { surname: 'First' }),
          });
          const again = await store.addPerson({
            ...a,
            person: personOf(ID_1, { surname: 'Second' }),
          });

          expect(again).toEqual(first);
          expect(await store.listPersons(a)).toEqual([first]);
        }
      );

      // NFR-09
      itTwoTrees(
        'updates with the version read, and refuses a stale one',
        async (store, { a }) => {
          await store.addPerson({
            ...a,
            person: personOf(ID_1, { surname: 'Old' }),
          });

          const update = (surname: string, version: number, id = ID_1) =>
            store.updatePerson({
              ...a,
              person: personOf(id, { surname }),
              version,
            });
          const updated = await update('New', 1);

          expect(updated.ok && updated.value.version).toBe(2);
          expect(updated.ok && updated.value.surname).toBe('New');
          expect(await update('Stale', 1)).toEqual(CONFLICT);
          expect(await update('Gone', 1, ID_2)).toEqual(NOT_FOUND);
          expect(
            (await store.findPerson({ ...a, personId: ID_1 }))?.surname
          ).toBe('New');
        }
      );

      // PPL-01
      itTwoTrees(
        'removes a date that an update leaves out',
        async (store, { a }) => {
          await store.addPerson({
            ...a,
            person: personOf(ID_1, { birth: '1850' }),
          });

          const updated = await store.updatePerson({
            ...a,
            person: personOf(ID_1, {}),
            version: 1,
          });

          expect(updated.ok && updated.value.birth).toBeUndefined();
        }
      );

      // NFR-09
      itTwoTrees(
        'lists by surname, given names, then id',
        async (store, { a }) => {
          const ids = [ID_3, ID_1, ID_2, ID_4];
          const names = [
            ['Bee', 'Ann'],
            ['Bee', 'Ann'],
            ['Bee', 'Abe'],
            ['Axe', 'Zed'],
          ];

          for (const [index, id] of ids.entries()) {
            const [surname, givenNames] = names[index];

            await store.addPerson({
              ...a,
              person: personOf(id, { givenNames, surname }),
            });
          }

          expectIds(await store.listPersons(a), [ID_4, ID_2, ID_1, ID_3]);
        }
      );

      // PPL-01
      itTwoTrees(
        'lists no more than the cap',
        async (store, { a }) => {
          for (let n = 0; n <= MAX_LISTED; n += 1) {
            await store.addPerson({
              ...a,
              person: personOf(
                `01900000-0000-7000-8000-${String(n).padStart(12, '0')}`,
                {}
              ),
            });
          }

          expect(await store.listPersons(a)).toHaveLength(MAX_LISTED);
        },
        60_000
      );

      // NFR-03
      itTwoTrees(
        'treats an id that is not a UUID as one that matches nothing',
        async (store, { a }) => {
          const { bad, badTree } = malformedScopes(a);

          await expectNoRows(store, ['listPersons'], [bad, badTree]);
          expect(
            await store.findPerson({
              ...a,
              personId: 'nope' as PersonId,
            })
          ).toBeUndefined();
          expect(
            await store.addPerson({ ...badTree, person: personOf(ID_1, {}) })
          ).toBeUndefined();
          expect(
            await store.addPerson({
              ...a,
              person: { ...personOf(ID_1, {}), id: 'nope' as PersonId },
            })
          ).toBeUndefined();
          expect(await store.listPersons(a)).toEqual([]);
          await expectNotFound(
            store.updatePerson({
              ...a,
              person: { ...personOf(ID_1, {}), id: 'nope' as PersonId },
              version: 1,
            })
          );
        }
      );

      // PPL-01
      itTwoTrees(
        'keeps one Person for an id in either case',
        async (store, { a }) => {
          const upper = ID_1.replace('a1', 'A1');

          await store.addPerson({
            ...a,
            person: personOf(upper, { surname: 'First' }),
          });
          await store.addPerson({
            ...a,
            person: personOf(ID_1, { surname: 'Second' }),
          });

          const listed = await store.listPersons(a);

          expect(listed.map(p => [p.id, p.surname])).toEqual([[ID_1, 'First']]);
        }
      );

      // NFR-09
      itConflictsOnBadVersion(twoTrees, async (store, a, version) => {
        await store.addPerson({ ...a, person: personOf(ID_1, {}) });

        return store.updatePerson({
          ...a,
          person: personOf(ID_1, { surname: 'New' }),
          version,
        });
      });

      // NFR-09
      itTwoTrees(
        'returns copies that a caller may change',
        async (store, { a }) => {
          const input = personOf(ID_1, {
            birth: '1850',
            variants: ['Anna'],
          });
          const added = await store.addPerson({ ...a, person: input });
          const found = await store.findPerson({ ...a, personId: ID_1 });
          const [listed] = await store.listPersons(a);

          for (const copy of [added, found, listed, input]) {
            copy?.variants.push('Changed');

            if (copy?.birth) {
              copy.birth.date1 = '1900';
            }
          }

          const saved = await store.findPerson({ ...a, personId: ID_1 });

          expect(saved?.variants).toEqual(['Anna']);
          expect(saved?.birth?.date1).toBe('1850');
        }
      );

      // NFR-09
      itTwoTrees('lists names in code-point order', async (store, { a }) => {
        await store.addPerson({
          ...a,
          person: personOf(ID_1, { surname: '\u{1D504}' }),
        });
        await store.addPerson({
          ...a,
          person: personOf(ID_2, { surname: 'Ａ' }),
        });

        // U+FF21 (bytes EF BC A1) sorts before U+1D504 (bytes F0 9D 94 84).
        expectIds(await store.listPersons(a), [ID_2, ID_1]);
      });
    });

    describe('relationships', () => {
      // PPL-02
      itPersons(
        'reads back a spouse married ABT 1870 and divorced 1885',
        async (store, { a }) => {
          const relationship = spouseOf(REL_1, ID_1, ID_2, {
            divorce: '1885',
            marriage: 'ABT 1870',
          });
          const expected = { ...relationship, version: 1 };

          expect(relationship).toMatchObject({
            divorce: { date1: '1885' },
            marriage: { qualifier: 'ABT' },
          });
          expect(await store.addRelationship({ ...a, relationship })).toEqual(
            savedAt(relationship, 1)
          );
          expect(
            await store.findRelationship({
              ...a,
              relationshipId: relationship.id,
            })
          ).toEqual(expected);
          expect(await store.listRelationships(a)).toEqual([expected]);
        }
      );

      // PPL-02
      itPersons(
        'reads back a parent with its subtype and no dates',
        async (store, { a }) => {
          const relationship = relOf({
            childId: ID_2,
            id: REL_1,
            parentId: ID_1,
            subtype: 'adoptive',
            type: 'parent',
          });

          await store.addRelationship({ ...a, relationship });

          expect(await store.listRelationships(a)).toEqual([
            { ...relationship, version: 1 },
          ]);
        }
      );

      // PPL-02
      itPersons(
        'leaves out the marriage and the divorce that a spouse does not have',
        async (store, { a }) => {
          for (const relationship of [
            spouseOf(REL_1, ID_1, ID_2, { divorce: '1885' }),
            spouseOf(REL_2, ID_1, ID_3, { marriage: '1870' }),
            spouseOf(REL_3, ID_2, ID_3),
          ]) {
            await store.addRelationship({ ...a, relationship });
          }

          const rows = await Promise.all(
            [REL_1, REL_2, REL_3].map(relationshipId =>
              store.findRelationship({
                ...a,
                relationshipId: relationshipId as RelationshipId,
              })
            )
          );

          expect(rows.map(row => 'marriage' in row!)).toEqual([
            false,
            true,
            false,
          ]);
          expect(rows.map(row => 'divorce' in row!)).toEqual([
            true,
            false,
            false,
          ]);
        }
      );

      // NFR-09
      itPersons(
        'refuses a Relationship that joins Persons of two Trees',
        async (store, { a }) => {
          for (const relationship of [
            parentOf(REL_1, ID_1, ID_4),
            parentOf(REL_1, ID_4, ID_1),
            spouseOf(REL_1, ID_1, ID_4),
            parentOf(REL_1, ID_1, '01900000-0000-7000-8000-0000000000ff'),
          ]) {
            await expectNotFound(store.addRelationship({ ...a, relationship }));
          }

          expect(await store.listRelationships(a)).toEqual([]);
        }
      );

      // NFR-09
      itPersons(
        'gives Account B the result of a Relationship that does not exist',
        async (store, { a, cross }) => {
          await store.addRelationship({
            ...a,
            relationship: parentOf(REL_1, ID_1, ID_2),
          });

          await expectSameRead(
            store.findRelationship({
              ...cross,
              relationshipId: REL_1 as RelationshipId,
            }),
            store.findRelationship({
              ...a,
              relationshipId: REL_2 as RelationshipId,
            })
          );
          expect(await store.listRelationships(cross)).toEqual([]);
          await expectNotFound(
            store.addRelationship({
              ...cross,
              relationship: parentOf(REL_2, ID_2, ID_3),
            })
          );
          await expectNotFound(
            store.updateRelationship({
              ...cross,
              relationship: relOf({
                childId: ID_2,
                id: REL_1,
                parentId: ID_1,
                subtype: 'step',
                type: 'parent',
              }),
              version: 1,
            })
          );
          expect(await store.listRelationships(a)).toHaveLength(1);
        }
      );

      // NFR-09
      itPersons(
        'keeps the same id apart in two Trees',
        async (store, { a, b }) => {
          await store.addPerson({ ...b, person: personOf(ID_1, {}) });
          await store.addRelationship({
            ...a,
            relationship: parentOf(REL_1, ID_1, ID_2),
          });
          await store.addRelationship({
            ...b,
            relationship: spouseOf(REL_1, ID_1, ID_4),
          });

          expect((await store.listRelationships(a))[0].type).toBe('parent');
          expect((await store.listRelationships(b))[0].type).toBe('spouse');
        }
      );

      // NFR-09
      itPersons(
        'ignores a repeated add with the same id',
        async (store, { a }) => {
          const first = await store.addRelationship({
            ...a,
            relationship: parentOf(REL_1, ID_1, ID_2),
          });
          const again = await store.addRelationship({
            ...a,
            relationship: spouseOf(REL_1, ID_2, ID_3),
          });

          expect(again).toEqual(first);
          expect(await store.listRelationships(a)).toEqual([
            first.ok && first.value,
          ]);
        }
      );

      // PPL-02
      itPersons(
        'updates the subtype with the version read, and refuses a stale one',
        async (store, { a }) => {
          await store.addRelationship({
            ...a,
            relationship: parentOf(REL_1, ID_1, ID_2),
          });

          const step = relOf({
            childId: ID_2,
            id: REL_1,
            parentId: ID_1,
            subtype: 'step',
            type: 'parent',
          });

          expect(
            await store.updateRelationship({
              ...a,
              relationship: step,
              version: 1,
            })
          ).toEqual(savedAt(step, 2));
          await expectConflict(
            store.updateRelationship({
              ...a,
              relationship: parentOf(REL_1, ID_1, ID_2),
              version: 1,
            })
          );
          expect(
            (await store.findRelationship({ ...a, relationshipId: step.id }))
              ?.version
          ).toBe(2);
          await expectNotFound(
            store.updateRelationship({
              ...a,
              relationship: parentOf(REL_2, ID_1, ID_2),
              version: 1,
            })
          );
        }
      );

      // PPL-02
      itPersons(
        'updates the dates, and removes one that an update leaves out',
        async (store, { a }) => {
          await store.addRelationship({
            ...a,
            relationship: spouseOf(REL_1, ID_1, ID_2, {
              divorce: '1885',
              marriage: '1870',
            }),
          });

          const next = spouseOf(REL_1, ID_1, ID_2, { marriage: 'ABT 1871' });
          const updated = await store.updateRelationship({
            ...a,
            relationship: next,
            version: 1,
          });

          expect(updated).toEqual(savedAt(next, 2));
          expect(updated.ok && updated.value).not.toHaveProperty('divorce');
        }
      );

      // PPL-02
      itPersons(
        'refuses an update that names other Persons or another type',
        async (store, { a }) => {
          await store.addRelationship({
            ...a,
            relationship: parentOf(REL_1, ID_1, ID_2),
          });

          for (const relationship of [
            parentOf(REL_1, ID_1, ID_3),
            parentOf(REL_1, ID_2, ID_1),
            spouseOf(REL_1, ID_1, ID_2),
          ]) {
            await expectNotFound(
              store.updateRelationship({ ...a, relationship, version: 1 })
            );
          }

          expect(
            (
              await store.findRelationship({
                ...a,
                relationshipId: REL_1 as RelationshipId,
              })
            )?.version
          ).toBe(1);
        }
      );

      // NFR-09
      itPersons('lists by id', async (store, { a }) => {
        for (const [id, parent, child] of [
          [REL_3, ID_1, ID_3],
          [REL_1, ID_1, ID_2],
          [REL_2, ID_2, ID_3],
        ]) {
          await store.addRelationship({
            ...a,
            relationship: parentOf(id, parent, child),
          });
        }

        expectIds(await store.listRelationships(a), [REL_1, REL_2, REL_3]);
      });

      // NFR-03
      itPersons(
        'treats an id that is not a UUID as one that matches nothing',
        async (store, { a }) => {
          const { bad, badTree } = malformedScopes(a);
          const badId = {
            ...parentOf(REL_1, ID_1, ID_2),
            id: 'nope',
          } as RelationshipInput;
          const badPerson = {
            ...parentOf(REL_1, ID_1, ID_2),
            childId: 'nope',
          } as RelationshipInput;

          await expectNoRows(store, ['listRelationships'], [bad, badTree]);
          expect(
            await store.findRelationship({
              ...a,
              relationshipId: 'nope' as RelationshipId,
            })
          ).toBeUndefined();

          for (const relationship of [badId, badPerson]) {
            await expectNotFound(store.addRelationship({ ...a, relationship }));
            await expectNotFound(
              store.updateRelationship({ ...a, relationship, version: 1 })
            );
          }

          await expectNotFound(
            store.addRelationship({
              ...badTree,
              relationship: parentOf(REL_1, ID_1, ID_2),
            })
          );
          expect(await store.listRelationships(a)).toEqual([]);
        }
      );

      // PPL-02
      itPersons(
        'keeps one Relationship for an id in either case',
        async (store, { a }) => {
          const upper = REL_1.toUpperCase();

          // A cast skips the schema, which makes the id lower case first.
          await store.addRelationship({
            ...a,
            relationship: {
              ...parentOf(REL_1, ID_1, ID_2),
              id: upper,
            } as RelationshipInput,
          });
          await store.addRelationship({
            ...a,
            relationship: parentOf(REL_1, ID_1, ID_3),
          });

          const listed = await store.listRelationships(a);

          expect(
            listed.map(r => [r.id, r.type === 'parent' && r.childId])
          ).toEqual([[REL_1, ID_2]]);
          expect(
            (
              await store.findRelationship({
                ...a,
                relationshipId: upper as RelationshipId,
              })
            )?.id
          ).toBe(REL_1);
        }
      );

      // NFR-09
      itConflictsOnBadVersion(withPersons, async (store, a, version) => {
        await store.addRelationship({
          ...a,
          relationship: parentOf(REL_1, ID_1, ID_2),
        });

        return store.updateRelationship({
          ...a,
          relationship: parentOf(REL_1, ID_1, ID_2),
          version,
        });
      });

      // NFR-09
      itPersons(
        'returns copies that a caller may change',
        async (store, { a }) => {
          const input = spouseOf(REL_1, ID_1, ID_2, { marriage: '1870' });
          const added = await store.addRelationship({
            ...a,
            relationship: input,
          });
          const found = await store.findRelationship({
            ...a,
            relationshipId: input.id,
          });
          const [listed] = await store.listRelationships(a);

          for (const copy of [added.ok && added.value, found, listed, input]) {
            if (copy && copy.type === 'spouse' && copy.marriage) {
              copy.marriage.date1 = '1900';
            }
          }

          const saved = await store.findRelationship({
            ...a,
            relationshipId: input.id,
          });

          expect(saved?.type === 'spouse' && saved.marriage?.date1).toBe(
            '1870'
          );
        }
      );
    });

    describe('places', () => {
      // PIN-02
      itTwoTrees(
        'reads back a Place at -33.925839, 18.423300 with its precision',
        async (store, { a }) => {
          const place = placeOf(PLACE_1, {
            latitude: -33.925_839,
            longitude: 18.4233,
            precision: 'suburb',
          });
          const expected = { ...place, version: 1 };

          expect(await store.addPlace({ ...a, place })).toEqual(
            savedAt(place, 1)
          );
          expect(await store.findPlace({ ...a, placeId: place.id })).toEqual(
            expected
          );
          expect(await store.listPlaces(a)).toEqual([expected]);
        }
      );

      // NFR-09
      itPlace(
        'gives Account B the result of a Place that does not exist',
        async (store, { a, cross }) => {
          await expectSameRead(
            store.findPlace({ ...cross, placeId: PLACE_1 }),
            store.findPlace({ ...a, placeId: PLACE_2 })
          );
          expect(await store.listPlaces(cross)).toEqual([]);
          await expectNotFound(
            store.addPlace({ ...cross, place: placeOf(PLACE_2, {}) })
          );
          await expectNotFound(
            store.updatePlace({
              ...cross,
              place: placeOf(PLACE_1, { latitude: 1 }),
              version: 1,
            })
          );
          expect(await store.listPlaces(a)).toHaveLength(1);
          expect((await store.listPlaces(a))[0]).toMatchObject({
            latitude: LATITUDE,
          });
        }
      );

      // NFR-09
      itPlace(
        'keeps the same id apart in two Trees',
        async (store, { a, b }) => {
          await store.addPlace({
            ...b,
            place: placeOf(PLACE_1, { latitude: 10 }),
          });

          expect((await store.listPlaces(a))[0]).toMatchObject({
            latitude: LATITUDE,
          });
          expect((await store.listPlaces(b))[0].latitude).toBe(10);
        }
      );

      // NFR-09
      itTwoTrees(
        'ignores a repeated add with the same id',
        async (store, { a }) => {
          const first = await store.addPlace({
            ...a,
            place: placeOf(PLACE_1, {}),
          });
          const again = await store.addPlace({
            ...a,
            place: placeOf(PLACE_1, { latitude: 10, precision: 'street' }),
          });

          expect(again).toEqual(first);
          expect(await store.listPlaces(a)).toEqual([first.ok && first.value]);
        }
      );

      // PIN-02
      itPlace(
        'updates with the version read, and refuses a stale one',
        async (store, { a }) => {
          const next = placeOf(PLACE_1, {
            latitude: -26.2,
            longitude: 28.04,
            precision: 'town',
          });

          expect(
            await store.updatePlace({ ...a, place: next, version: 1 })
          ).toEqual(savedAt(next, 2));

          const stale = placeOf(PLACE_1, { latitude: 5 });

          await expectConflict(
            store.updatePlace({ ...a, place: stale, version: 1 })
          );
          expect(await store.findPlace({ ...a, placeId: PLACE_1 })).toEqual(
            rowAt(next, 2)
          );
          await expectNotFound(
            store.updatePlace({
              ...a,
              place: placeOf(PLACE_2, {}),
              version: 1,
            })
          );
        }
      );

      // NFR-09
      itTwoTrees('lists by id', async (store, { a }) => {
        await addPlaces(store, a, [PLACE_3, PLACE_1, PLACE_2]);

        expectIds(await store.listPlaces(a), [PLACE_1, PLACE_2, PLACE_3]);
      });

      // NFR-09
      itTwoTrees(
        'lists no more than the cap, ordered by id',
        async (store, { a }) => {
          const idOf = (n: number) =>
            `01900000-0000-7000-a000-${String(n).padStart(12, '0')}`;

          for (let n = MAX_PLACES; n >= 0; n -= 1) {
            await store.addPlace({ ...a, place: placeOf(idOf(n), {}) });
          }

          const listed = await store.listPlaces(a);

          expectCapped(listed, MAX_PLACES, idOf);

          // NFR-04: the pages have no total cap.
          await expectPaged<PlaceId>(
            after => store.pagePlaces({ ...a, after }),
            idsUpTo(MAX_PLACES + 1, idOf)
          );

          // EXP-04: the name list covers only the Places that the Place list returns.
          for (const n of [0, MAX_PLACES]) {
            const saved = await store.replacePlaceNames({
              ...a,
              ...placeNamesInputSchema.parse({
                names: [{ name: 'Port Elizabeth' }],
                placeId: idOf(n),
              }),
              version: 1,
            });

            expect(saved.ok).toBe(true);
          }

          expect(
            (await store.listPlaceNames(a)).map(entry => entry.placeId)
          ).toEqual([idOf(0)]);
        },
        120_000
      );

      // NFR-03
      itTwoTrees(
        'treats an id that is not a UUID as one that matches nothing',
        async (store, { a }) => {
          const { bad, badTree } = malformedScopes(a);
          const badId = { ...placeOf(PLACE_1, {}), id: 'nope' } as PlaceInput;

          await expectNoRows(store, ['listPlaces'], [bad, badTree]);
          expect(
            await store.findPlace({ ...a, placeId: 'nope' as PlaceId })
          ).toBeUndefined();
          await expectNotFound(store.addPlace({ ...a, place: badId }));
          await expectNotFound(
            store.updatePlace({ ...a, place: badId, version: 1 })
          );
          await expectNotFound(
            store.addPlace({ ...badTree, place: placeOf(PLACE_1, {}) })
          );
          expect(await store.listPlaces(a)).toEqual([]);
        }
      );

      // NFR-09
      itTwoTrees(
        'keeps one Place for an id in either case',
        async (store, { a }) => {
          const upper = PLACE_1.toUpperCase();

          // A cast skips the schema, which makes the id lower case first.
          await store.addPlace({
            ...a,
            place: { ...placeOf(PLACE_1, {}), id: upper } as PlaceInput,
          });
          await store.addPlace({
            ...a,
            place: placeOf(PLACE_1, { latitude: 10 }),
          });

          const listed = await store.listPlaces(a);

          expect(listed.map(p => [p.id, p.latitude])).toEqual([
            [PLACE_1, -33.9],
          ]);
          expect(
            (await store.findPlace({ ...a, placeId: upper as PlaceId }))?.id
          ).toBe(PLACE_1);
        }
      );

      // NFR-09
      itConflictsOnBadVersion(withPlace, (store, a, version) =>
        store.updatePlace({ ...a, place: placeOf(PLACE_1, {}), version })
      );

      // NFR-09
      itTwoTrees(
        'returns copies that a caller may change',
        async (store, { a }) => {
          const input = placeOf(PLACE_1, {});
          const added = await store.addPlace({ ...a, place: input });
          const found = await store.findPlace({ ...a, placeId: input.id });
          const [listed] = await store.listPlaces(a);

          for (const copy of [added.ok && added.value, found, listed, input]) {
            if (copy) {
              copy.latitude = 1;
            }
          }

          expect((await store.listPlaces(a))[0]).toMatchObject({
            latitude: LATITUDE,
          });
        }
      );
    });

    describe('place names', () => {
      const namesInput = (
        placeId: string,
        names: { from?: string; name: string; to?: string }[]
      ) => placeNamesInputSchema.parse({ names, placeId });
      const PE = { name: 'Port Elizabeth', to: '2021' };
      const GQEBERHA = { from: '2021', name: 'Gqeberha' };

      /** `withPlace`, with Place 1 named `PE` at version 1. */
      const withPeName = async (store: TreeStore) => {
        const trees = await withPlace(store);

        await store.replacePlaceNames({
          ...trees.a,
          ...namesInput(PLACE_1, [PE]),
          version: 1,
        });

        return trees;
      };
      const itPeName = itWith(withPeName);

      // EXP-04
      itPlace(
        'lists the names of a Place with no From first, then by From, name and To',
        async (store, { a }) => {
          const input = namesInput(PLACE_1, [
            GQEBERHA,
            { from: '1900', name: 'B' },
            { from: '1900', name: 'A', to: '1950' },
            { from: '1900', name: 'A', to: '1920' },
            { from: '1900', name: 'A' },
            PE,
            { name: 'É' },
            { name: 'Z' },
          ]);

          await store.replacePlaceNames({ ...a, ...input, version: 1 });

          const [listed] = await store.listPlaceNames(a);

          expect(listed.placeId).toBe(PLACE_1);
          expect(
            listed.names.map(n => [n.name, n.from?.date1, n.to?.date1])
          ).toEqual([
            ['Port Elizabeth', undefined, '2021'],
            ['Z', undefined, undefined],
            ['É', undefined, undefined],
            ['A', '1900', '1920'],
            ['A', '1900', '1950'],
            ['A', '1900', undefined],
            ['B', '1900', undefined],
            ['Gqeberha', '2021', undefined],
          ]);
        }
      );

      // EXP-04
      itPlace(
        'puts a name with a To before the same name with none, whatever the input order',
        async (store, { a }) => {
          for (const names of [
            [{ name: 'C' }, { name: 'C', to: '1999' }],
            [{ name: 'C', to: '1999' }, { name: 'C' }],
          ]) {
            const input = namesInput(PLACE_1, names);
            const saved = await store.replacePlaceNames({
              ...a,
              ...input,
              version: names[0].to === undefined ? 1 : 2,
            });

            expect(saved.ok && saved.value.names.map(n => n.to?.date1)).toEqual(
              ['1999', undefined]
            );
          }
        }
      );

      // EXP-04
      itPlace(
        'gives both names with their dates, Port Elizabeth first',
        async (store, { a }) => {
          const input = namesInput(PLACE_1, [GQEBERHA, PE]);

          await store.replacePlaceNames({ ...a, ...input, version: 1 });

          expect(await store.listPlaceNames(a)).toEqual([
            {
              names: [input.names[1], input.names[0]],
              placeId: PLACE_1,
              version: 2,
            },
          ]);
        }
      );

      // EXP-04: a save with this version conflicts if the names changed after the read.
      itPeName(
        'lists the Place version that it read with the names',
        async (store, { a }) => {
          expect((await store.listPlaceNames(a))[0].version).toBe(2);

          await store.updatePlace({
            ...a,
            place: placeOf(PLACE_1, {}),
            version: 2,
          });

          expect((await store.listPlaceNames(a))[0].version).toBe(3);
        }
      );

      // EXP-04: the dialog takes its rows and its version from this one read.
      itPlace(
        'finds the names of one Place with the version of the same read',
        async (store, { a }) => {
          expect(
            await store.findPlaceNames({ ...a, placeId: PLACE_1 })
          ).toEqual({ names: [], placeId: PLACE_1, version: 1 });

          const input = namesInput(PLACE_1, [GQEBERHA, PE]);

          await store.replacePlaceNames({ ...a, ...input, version: 1 });

          expect(
            await store.findPlaceNames({ ...a, placeId: PLACE_1 })
          ).toEqual({
            names: [input.names[1], input.names[0]],
            placeId: PLACE_1,
            version: 2,
          });
        }
      );

      // EXP-04
      itPlace(
        'finds no names for a missing Place, another Tree or an id that is not a UUID',
        async (store, { a, b }) => {
          expect(
            await store.findPlaceNames({ ...a, placeId: PLACE_2 })
          ).toBeUndefined();
          expect(
            await store.findPlaceNames({ ...b, placeId: PLACE_1 })
          ).toBeUndefined();
          expect(
            await store.findPlaceNames({ ...a, placeId: 'nope' as PlaceId })
          ).toBeUndefined();
        }
      );

      // EXP-04
      itPlace(
        'finds no names for a Place in a Tree of another Account',
        async (store, { cross }) => {
          expect(
            await store.findPlaceNames({ ...cross, placeId: PLACE_1 })
          ).toBeUndefined();
          expect(await store.listPlaceNames(cross)).toEqual([]);
        }
      );

      // EXP-04
      itPlace(
        'leaves out the From and the To that a name does not have',
        async (store, { a }) => {
          const input = namesInput(PLACE_1, [
            { from: '2021', name: 'F' },
            { name: 'T', to: '2021' },
            { name: 'Only' },
          ]);
          const saved = await store.replacePlaceNames({
            ...a,
            ...input,
            version: 1,
          });
          const keysOf = (names: PlaceName[]) =>
            names.map(name => Object.keys(name).toSorted());
          const expected = [['name'], ['name', 'to'], ['from', 'name']];

          expect(saved.ok && keysOf(saved.value.names)).toEqual(expected);
          expect(
            keysOf(
              (await store.findPlaceNames({ ...a, placeId: PLACE_1 }))!.names
            )
          ).toEqual(expected);
          expect(keysOf((await store.listPlaceNames(a))[0].names)).toEqual(
            expected
          );
        }
      );

      // EXP-04
      itPlace(
        'saves a name that starts and ends in one year',
        async (store, { a }) => {
          const input = namesInput(PLACE_1, [
            { from: '1850', name: 'A', to: '1850' },
          ]);
          const saved = await store.replacePlaceNames({
            ...a,
            ...input,
            version: 1,
          });

          expect(saved.ok).toBe(true);
        }
      );

      // EXP-04
      itPlace(
        'saves two names with the same text and other dates',
        async (store, { a }) => {
          const input = namesInput(PLACE_1, [
            { name: 'Same', to: '1900' },
            { from: '1950', name: 'Same' },
          ]);

          await store.replacePlaceNames({ ...a, ...input, version: 1 });

          expect((await store.listPlaceNames(a))[0].names).toEqual(input.names);
        }
      );

      // EXP-04
      itPlace(
        'returns the Place with its names at the next version',
        async (store, { a }) => {
          const input = namesInput(PLACE_1, [PE]);

          expect(
            await store.replacePlaceNames({ ...a, ...input, version: 1 })
          ).toEqual({
            ok: true,
            value: { ...placeOf(PLACE_1, {}), names: input.names, version: 2 },
          });
          expect(
            (await store.findPlace({ ...a, placeId: PLACE_1 }))?.version
          ).toBe(2);
        }
      );

      // EXP-04
      itPlace(
        'replaces the names, and a save with no names leaves the Place with none',
        async (store, { a }) => {
          const first = namesInput(PLACE_1, [PE, GQEBERHA]);
          const second = namesInput(PLACE_1, [{ name: 'Only' }]);

          await store.replacePlaceNames({ ...a, ...first, version: 1 });
          await store.replacePlaceNames({ ...a, ...second, version: 2 });

          expect(await store.listPlaceNames(a)).toEqual([
            { names: second.names, placeId: PLACE_1, version: 3 },
          ]);

          const cleared = await store.replacePlaceNames({
            ...a,
            ...namesInput(PLACE_1, []),
            version: 3,
          });

          expect(cleared).toMatchObject({ ok: true, value: { names: [] } });
          expect(await store.listPlaceNames(a)).toEqual([]);
        }
      );

      // EXP-04
      itPeName(
        'gives conflict for an old version and changes nothing',
        async (store, { a }) => {
          for (const version of [1, 0, 1.5, Number.NaN, 2 ** 31, -1]) {
            await expectConflict(
              store.replacePlaceNames({
                ...a,
                ...namesInput(PLACE_1, [{ name: 'New' }]),
                version,
              })
            );
          }

          expect(
            (await store.listPlaceNames(a))[0].names.map(n => n.name)
          ).toEqual(['Port Elizabeth']);
          expect(
            (await store.findPlace({ ...a, placeId: PLACE_1 }))?.version
          ).toBe(2);
        }
      );

      // NFR-09
      itPlace(
        'gives not-found for a missing Place, another Tree and an id that is not a UUID',
        async (store, { a, b, cross }) => {
          const input = namesInput(PLACE_1, [PE]);
          const attempts = [
            { ...a, ...namesInput(PLACE_2, [PE]), version: 1 },
            { ...cross, ...input, version: 1 },
            { ...b, ...input, version: 1 },
            { ...a, ...input, placeId: 'nope' as PlaceId, version: 1 },
            {
              ...a,
              ...input,
              treeId: MALFORMED_TREE,
              version: 1,
            },
          ];

          for (const attempt of attempts) {
            await expectNotFound(store.replacePlaceNames(attempt));
          }

          expect(await store.listPlaceNames(a)).toEqual([]);
          expect(
            (await store.findPlace({ ...a, placeId: PLACE_1 }))?.version
          ).toBe(1);
        }
      );

      // NFR-09, NFR-10
      itPlace(
        'lists the names of one Tree only, and none for an Account without access',
        async (store, { a, b }) => {
          await store.addPlace({ ...b, place: placeOf(PLACE_1, {}) });
          await store.replacePlaceNames({
            ...a,
            ...namesInput(PLACE_1, [PE]),
            version: 1,
          });

          expect(await store.listPlaceNames(b)).toEqual([]);
          expect(
            await store.listPlaceNames({
              accountId: b.accountId,
              treeId: a.treeId,
            })
          ).toEqual([]);
          expect(
            await store.listPlaceNames({
              accountId: MALFORMED_ACCOUNT,
              treeId: a.treeId,
            })
          ).toEqual([]);
        }
      );

      // EXP-04
      itPlace('lists only Places with a name', async (store, { a }) => {
        await store.addPlace({ ...a, place: placeOf(PLACE_2, {}) });
        await store.replacePlaceNames({
          ...a,
          ...namesInput(PLACE_2, [PE]),
          version: 1,
        });

        expect(
          (await store.listPlaceNames(a)).map(entry => entry.placeId)
        ).toEqual([PLACE_2]);
      });

      // EXP-04
      itPlace(
        'returns copies that a caller may change',
        async (store, { a }) => {
          const input = namesInput(PLACE_1, [PE]);
          const saved = await store.replacePlaceNames({
            ...a,
            ...input,
            version: 1,
          });
          const [listed] = await store.listPlaceNames(a);

          listed.names[0].name = 'Changed';
          input.names[0].name = 'Changed';

          if (saved.ok) {
            saved.value.names[0].name = 'Changed';
          }

          expect(
            (await store.listPlaceNames(a))[0].names.map(n => n.name)
          ).toEqual(['Port Elizabeth']);
        }
      );
    });

    describe('pins', () => {
      /** Two Trees; Tree A holds Persons 1 to 3 and Places 1 and 2. Tree B holds Person 4 and Place 3. */
      const withRows = async (store: TreeStore) => {
        const trees = await withPersons(store);

        await addPlaces(store, trees.a, [PLACE_1, PLACE_2]);
        await addPlaces(store, trees.b, [PLACE_3]);

        return trees;
      };

      /** `withRows`, with Pin 1 in Tree A. */
      const withPin = async (store: TreeStore) => {
        const trees = await withRows(store);

        await store.addPin({ ...trees.a, pin: pinOf(PIN_1) });

        return trees;
      };
      const itRows = itWith(withRows);
      const itPin = itWith(withPin);

      // PIN-02, PIN-04
      itRows(
        'reads back every field of a Pin dated ABT 1850',
        async (store, { a }) => {
          const pin = pinOf(PIN_1, {
            address: '1 Test Street',
            date: 'ABT 1850',
            eventType: 'baptism',
            notes: 'Synthetic.',
            sources: 'Synthetic register.',
          });
          const expected = { ...pin, version: 1 };

          expect(pin.date.qualifier).toBe('ABT');
          expect(await store.addPin({ ...a, pin })).toEqual(savedAt(pin, 1));
          expect(await findPin1(store, a)).toEqual(expected);
        }
      );

      // PIN-06
      itRows(
        'saves three Persons pinned to one Place',
        async (store, { a }) => {
          for (const added of await pinThree(store, a)) {
            expect(added.ok).toBe(true);
          }

          for (const pinId of [PIN_1, PIN_2, PIN_3]) {
            expect((await store.findPin({ ...a, pinId }))?.placeId).toBe(
              PLACE_1
            );
          }
        }
      );

      // PIN-01, PIN-02
      itRows(
        'saves a new Place and its Pin in one step',
        async (store, { a }) => {
          const place = placeOf(PLACE_3, { precision: 'farm' });
          const pin = pinOf(PIN_1, { placeId: PLACE_3 });

          expect(await store.addPinAt({ ...a, pin, place })).toEqual(
            savedAt(pin, 1)
          );
          expect(await store.findPlace({ ...a, placeId: PLACE_3 })).toEqual(
            rowAt(place, 1)
          );
          expect(await findPin1(store, a)).toEqual(rowAt(pin, 1));
        }
      );

      // PIN-01
      itRows(
        'joins the Pin to the new Place, whatever its placeId says',
        async (store, { a }) => {
          const saved = await store.addPinAt({
            ...a,
            pin: pinOf(PIN_1, { placeId: PLACE_1 }),
            place: placeOf(PLACE_4, {}),
          });

          expect(saved.ok && saved.value.placeId).toBe(PLACE_4);
        }
      );

      // PIN-01
      itRows('saves no Place when the Pin is refused', async (store, { a }) => {
        await expectPinAtRefused(store, a, placeOf(PLACE_4, {}));
        expect(
          await store.findPlace({ ...a, placeId: PLACE_4 })
        ).toBeUndefined();
        expect(await store.listPlaces(a)).toHaveLength(2);
        expect(await findPin1(store, a)).toBeUndefined();
      });

      // PIN-01
      itRows(
        'keeps a Place that was saved before a refused Pin',
        async (store, { a }) => {
          await expectPinAtRefused(store, a, placeOf(PLACE_1, {}));
          expect(
            (await store.findPlace({ ...a, placeId: PLACE_1 }))?.version
          ).toBe(1);
        }
      );

      // NFR-09
      itRows(
        'saves nothing for another Account’s Tree or a bad Place id',
        async (store, { a, b, cross }) => {
          await expectNotFound(
            store.addPinAt({
              ...cross,
              pin: pinOf(PIN_1),
              place: placeOf(PLACE_4, {}),
            })
          );
          await expectNotFound(
            store.addPinAt({
              ...a,
              pin: pinOf(PIN_1),
              place: BAD_PLACE,
            })
          );
          expect(await store.listPlaces(a)).toHaveLength(2);
          expect(await store.listPlaces(b)).toHaveLength(1);
          expect(await store.listPins(a)).toEqual([]);
        }
      );

      // NFR-09
      itRows(
        'saves and names nothing for a named Pin at a Place that cannot be saved',
        async (store, { a, cross }) => {
          const places = [
            [cross, placeOf(PLACE_4, {})],
            [a, BAD_PLACE],
          ] as const;

          for (const [scope, place] of places) {
            await expectNotFound(
              store.addPinAt({
                ...scope,
                name: 'Named',
                pin: pinOf(PIN_1),
                place,
              })
            );
            await expectNotFound(
              store.updatePinAt({
                ...scope,
                name: 'Named',
                pin: pinOf(PIN_1),
                place,
                version: 1,
              })
            );
          }

          expect(await store.listPlaceNames(a)).toEqual([]);
          expect(await store.listPins(a)).toEqual([]);
        }
      );

      // PIN-01
      itRows(
        'saves one Pin and one Place for a repeat of the same ids',
        async (store, { a }) => {
          const input = {
            ...a,
            pin: pinOf(PIN_1, { placeId: PLACE_4 }),
            place: placeOf(PLACE_4, {}),
          };
          const first = await store.addPinAt(input);
          const again = await store.addPinAt({
            ...input,
            pin: { ...input.pin, eventType: 'death' },
          });

          expect(again).toEqual(first);
          expect(await store.listPlaces(a)).toHaveLength(3);
          expect(await store.listPins(a)).toHaveLength(1);
        }
      );

      const RIET = { name: 'Rietfontein' };
      const versionOf = async (store: TreeStore, a: TreeScope, id: PlaceId) =>
        (await store.findPlace({ ...a, placeId: id }))?.version;
      const namesOf = async (store: TreeStore, a: TreeScope) =>
        (await store.listPlaceNames(a)).map(({ names, placeId, version }) => ({
          names,
          placeId,
          version,
        }));
      /** Only Place 4 has names, at version 1: the name `RIET`. */
      const expectOnlyRiet = async (store: TreeStore, a: TreeScope) => {
        expect(await namesOf(store, a)).toEqual([
          { names: [RIET], placeId: PLACE_4, version: 1 },
        ]);
      };
      /** A named Place 1 beside the Pins of `withRows`. */
      const withNamedPlace = async (store: TreeStore) => {
        const trees = await withRows(store);

        await store.replacePlaceNames({
          ...trees.a,
          ...placeNamesInputSchema.parse({
            names: [{ name: 'Old Farm' }],
            placeId: PLACE_1,
          }),
          version: 1,
        });

        return trees;
      };

      // EXP-04, PIN-01: M3.3.13 D5
      itRows(
        'saves a new Place with its name at version 1, and its Pin',
        async (store, { a }) => {
          expect(
            (
              await store.addPinAt({
                ...a,
                name: 'Rietfontein',
                pin: pinOf(PIN_1, { placeId: PLACE_4 }),
                place: placeOf(PLACE_4, {}),
              })
            ).ok
          ).toBe(true);
          await expectOnlyRiet(store, a);
          expect((await findPin1(store, a))?.placeId).toBe(PLACE_4);
        }
      );

      // EXP-04, PIN-01: M3.3.13 D5
      itRows(
        'saves no Place, name or Pin when a new Place’s Pin is refused',
        async (store, { a }) => {
          await expectNotFound(
            store.addPinAt({
              ...a,
              name: 'Rietfontein',
              pin: pinOf(PIN_1, { personId: ID_4 }),
              place: placeOf(PLACE_4, {}),
            })
          );
          expect(await store.listPlaces(a)).toHaveLength(2);
          expect(await namesOf(store, a)).toEqual([]);
          expect(await store.listPins(a)).toEqual([]);
        }
      );

      // EXP-04: M3.3.13 D5
      itRows(
        'keeps the names of a Place saved before, and returns the Pin of a repeat',
        async (store, { a }) => {
          const input = {
            ...a,
            name: 'Rietfontein',
            pin: pinOf(PIN_1, { placeId: PLACE_4 }),
            place: placeOf(PLACE_4, {}),
          };
          const first = await store.addPinAt(input);

          expect(await store.addPinAt({ ...input, name: 'Other' })).toEqual(
            first
          );
          await expectOnlyRiet(store, a);
          expect(
            (
              await store.addPinAt({
                ...a,
                name: 'Other',
                pin: pinOf(PIN_2),
                place: placeOf(PLACE_1, {}),
              })
            ).ok
          ).toBe(true);
          await expectOnlyRiet(store, a);
          expect(await versionOf(store, a, PLACE_1)).toBe(1);
        }
      );

      // EXP-04: M3.3.13 D5
      itRows(
        'names a Place with no names with the Pin, and raises its version by 1',
        async (store, { a }) => {
          const pin = pinOf(PIN_1);

          expect(
            await store.addPin({ ...a, name: 'Rietfontein', pin })
          ).toEqual(savedAt(pin, 1));
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_1, version: 2 },
          ]);
        }
      );

      // EXP-04: M3.3.13 D5
      itWith(withNamedPlace)(
        'gives conflict for a Place with names, and changes nothing',
        async (store, { a }) => {
          const before = await namesOf(store, a);

          await expectConflict(
            store.addPin({ ...a, name: 'Rietfontein', pin: pinOf(PIN_1) })
          );
          expect(await namesOf(store, a)).toEqual(before);
          expect(await versionOf(store, a, PLACE_1)).toBe(2);
          expect(await findPin1(store, a)).toBeUndefined();
        }
      );

      // EXP-04: M3.3.13 D5
      itRows(
        'saves no name when the Pin is refused',
        async (store, { a, cross }) => {
          for (const [scope, pin] of [
            [a, pinOf(PIN_1, { personId: ID_4 })],
            [a, pinOf(PIN_1, { placeId: PLACE_3 })],
            [cross, pinOf(PIN_1)],
            [a, { ...pinOf(PIN_1), placeId: 'not-a-uuid' as PlaceId }],
          ] as const) {
            await expectNotFound(
              store.addPin({ ...scope, name: 'Rietfontein', pin })
            );
          }

          expect(await namesOf(store, a)).toEqual([]);
          expect(await versionOf(store, a, PLACE_1)).toBe(1);
          expect(await store.listPins(a)).toEqual([]);
        }
      );

      // EXP-04: M3.3.13 D5
      itPin(
        'names the Place when it updates a Pin, and gives conflict for a named Place',
        async (store, { a }) => {
          const pin = pinOf(PIN_1, { eventType: 'death' });

          expect(
            await store.updatePin({
              ...a,
              name: 'Rietfontein',
              pin,
              version: 1,
            })
          ).toEqual(savedAt(pin, 2));
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_1, version: 2 },
          ]);
          await expectConflict(
            store.updatePin({
              ...a,
              name: 'Other',
              pin: pinOf(PIN_1),
              version: 2,
            })
          );
          expect((await findPin1(store, a))?.version).toBe(2);
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_1, version: 2 },
          ]);
        }
      );

      // EXP-04: M3.3.13 D5
      itPin('saves no name for a stale update', async (store, { a }) => {
        await expectConflict(
          store.updatePin({
            ...a,
            name: 'Rietfontein',
            pin: pinOf(PIN_1),
            version: 5,
          })
        );
        expect(await namesOf(store, a)).toEqual([]);
        expect(await versionOf(store, a, PLACE_1)).toBe(1);
      });

      // EXP-04: M3.3.13 D5
      itPin(
        'moves a Pin to a new Place with its name',
        async (store, { a }) => {
          expect(
            (
              await store.updatePinAt({
                ...a,
                name: 'Rietfontein',
                pin: pinOf(PIN_1),
                place: placeOf(PLACE_4, {}),
                version: 1,
              })
            ).ok
          ).toBe(true);
          await expectOnlyRiet(store, a);
          await expectConflict(
            store.updatePinAt({
              ...a,
              name: 'Other',
              pin: pinOf(PIN_1),
              place: placeOf(PLACE_2, {}),
              version: 9,
            })
          );
          await expectOnlyRiet(store, a);
        }
      );

      // PIN-02
      itRows(
        'moves a Pin to a new Place and keeps the old Place with the other Pins',
        async (store, { a }) => {
          await pinThree(store, a);

          const place = placeOf(PLACE_4, { precision: 'farm' });
          const pin = pinOf(PIN_1, { eventType: 'death', placeId: PLACE_1 });

          expect(
            await store.updatePinAt({ ...a, pin, place, version: 1 })
          ).toEqual({
            ok: true,
            value: { ...pin, placeId: PLACE_4, version: 2 },
          });
          expect(await store.findPlace({ ...a, placeId: PLACE_4 })).toEqual(
            rowAt(place, 1)
          );
          expect(await store.findPlace({ ...a, placeId: PLACE_1 })).toEqual(
            rowAt(placeOf(PLACE_1, {}), 1)
          );

          const placed = (await store.listPins(a)).map(saved => saved.placeId);

          expect(placed.sort()).toEqual([PLACE_1, PLACE_1, PLACE_4]);
        }
      );

      // PIN-02
      itRows(
        'saves no Place when the update is refused',
        async (store, { a }) => {
          const place = placeOf(PLACE_4, {});

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          await expectNotFound(
            store.updatePinAt({
              ...a,
              pin: pinOf(PIN_1, { personId: ID_4 }),
              place,
              version: 1,
            })
          );
          await expectNotFound(
            store.updatePinAt({
              ...a,
              pin: pinOf(PIN_2),
              place,
              version: 1,
            })
          );
          expect(
            await store.findPlace({ ...a, placeId: PLACE_4 })
          ).toBeUndefined();
          expect((await findPin1(store, a))?.version).toBe(1);
        }
      );

      // PIN-02
      itPin(
        'gives conflict for a stale version and saves no Place',
        async (store, { a }) => {
          await expectConflict(
            store.updatePinAt({
              ...a,
              pin: pinOf(PIN_1),
              place: placeOf(PLACE_4, {}),
              version: 2,
            })
          );
          expect(
            await store.findPlace({ ...a, placeId: PLACE_4 })
          ).toBeUndefined();
        }
      );

      // PIN-02
      itRows(
        'gives conflict for a repeat of a saved update and saves no second Place',
        async (store, { a }) => {
          const input = {
            ...a,
            pin: pinOf(PIN_1),
            place: placeOf(PLACE_4, {}),
            version: 1,
          };

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          expect((await store.updatePinAt(input)).ok).toBe(true);
          await expectConflict(store.updatePinAt(input));
          expect(await store.listPlaces(a)).toHaveLength(3);
          expect((await findPin1(store, a))?.version).toBe(2);
        }
      );

      // NFR-09
      itPin(
        'refuses another Account’s Tree and a bad Place id',
        async (store, { a, cross }) => {
          await expectNotFound(
            store.updatePinAt({
              ...cross,
              pin: pinOf(PIN_1),
              place: placeOf(PLACE_4, {}),
              version: 1,
            })
          );
          await expectNotFound(
            store.updatePinAt({
              ...a,
              pin: pinOf(PIN_1),
              place: BAD_PLACE,
              version: 1,
            })
          );
          expect(await store.listPlaces(a)).toHaveLength(2);
          expect((await findPin1(store, a))?.version).toBe(1);
        }
      );

      // NFR-09
      itRows(
        'saves a new Place in the own Tree for the id of a Place in another Tree',
        async (store, { a, b }) => {
          const before = await store.findPlace({ ...b, placeId: PLACE_3 });

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          const saved = await store.updatePinAt({
            ...a,
            pin: pinOf(PIN_1),
            place: placeOf(PLACE_3, { latitude: 10, longitude: 20 }),
            version: 1,
          });

          expect(saved.ok && saved.value.placeId).toBe(PLACE_3);
          expect(
            await store.findPlace({ ...a, placeId: PLACE_3 })
          ).toMatchObject({
            latitude: 10,
            longitude: 20,
          });
          expect(await store.findPlace({ ...b, placeId: PLACE_3 })).toEqual(
            before
          );
        }
      );

      // NFR-09
      itRows(
        'refuses a Pin whose Person or Place is in another Tree',
        async (store, { a }) => {
          for (const fields of [
            { personId: ID_4 },
            { placeId: PLACE_3 },
            { personId: '01900000-0000-7000-8000-0000000000ff' },
            { placeId: '01900000-0000-7000-a000-0000000000ff' },
          ]) {
            await expectNotFound(
              store.addPin({ ...a, pin: pinOf(PIN_1, fields) })
            );
          }

          expect(await findPin1(store, a)).toBeUndefined();
        }
      );

      // NFR-09
      itPin(
        'gives Account B the result of a Pin that does not exist',
        async (store, { a, cross }) => {
          await expectSameRead(
            findPin1(store, cross),
            store.findPin({ ...a, pinId: PIN_2 })
          );
          await expectNotFound(store.addPin({ ...cross, pin: pinOf(PIN_2) }));
          await expectNotFound(
            store.updatePin({
              ...cross,
              pin: pinOf(PIN_1, { eventType: 'death' }),
              version: 1,
            })
          );
          expect((await findPin1(store, a))?.eventType).toBe('residence');
          expect(await store.findPin({ ...a, pinId: PIN_2 })).toBeUndefined();
        }
      );

      // NFR-09
      itPin('keeps the same id apart in two Trees', async (store, { a, b }) => {
        await store.addPin({
          ...b,
          pin: pinOf(PIN_1, {
            eventType: 'death',
            personId: ID_4,
            placeId: PLACE_3,
          }),
        });

        expect((await findPin1(store, a))?.eventType).toBe('residence');
        expect((await findPin1(store, b))?.eventType).toBe('death');
      });

      // NFR-09
      itRows(
        'ignores a repeated add with the same id',
        async (store, { a }) => {
          const first = await store.addPin({ ...a, pin: pinOf(PIN_1) });
          const again = await store.addPin({
            ...a,
            pin: pinOf(PIN_1, { eventType: 'death', personId: ID_2 }),
          });

          expect(again).toEqual(first);
          expect(await findPin1(store, a)).toEqual(first.ok && first.value);
        }
      );

      // PIN-02
      itPin(
        'updates with the version read, and refuses a stale one',
        async (store, { a }) => {
          const next = pinOf(PIN_1, {
            address: 'New',
            date: 'MAR 1851',
            eventType: 'burial',
            personId: ID_2,
            placeId: PLACE_2,
          });

          expect(
            await store.updatePin({ ...a, pin: next, version: 1 })
          ).toEqual(savedAt(next, 2));
          await expectConflict(
            store.updatePin({
              ...a,
              pin: pinOf(PIN_1, { eventType: 'death' }),
              version: 1,
            })
          );
          expect(await findPin1(store, a)).toEqual(rowAt(next, 2));
          await expectNotFound(
            store.updatePin({ ...a, pin: pinOf(PIN_2), version: 1 })
          );
        }
      );

      // PIN-10
      describe('with no Place', () => {
        itRows(
          'saves, reads and lists a Pin with no Place id',
          async (store, { a }) => {
            const pin = unplacedPinOf(PIN_1);
            const expected = { ...pin, version: 1 };
            const day = toDay('1850-06-01');

            expect(pin).not.toHaveProperty('placeId');
            expect(await store.addPin({ ...a, pin })).toEqual(savedAt(pin, 1));

            const found = await findPin1(store, a);

            expect(found).toEqual(expected);
            expect(found).not.toHaveProperty('placeId');
            expect(await store.listPins(a)).toHaveLength(1);
            expect(
              await store.listPersonPins({ ...a, personId: ID_1 })
            ).toHaveLength(1);
            expect(await store.listPinsOn({ ...a, day })).toHaveLength(1);
            expect(await store.addPin({ ...a, pin })).toEqual(savedAt(pin, 1));
          }
        );

        itRows(
          'refuses a Pin with no Place for a Person of another Tree',
          async (store, { a }) => {
            await expectNotFound(
              store.addPin({
                ...a,
                pin: unplacedPinOf(PIN_1, { personId: ID_4 }),
              })
            );
          }
        );

        itRows(
          'removes the Place of a Pin and keeps the Place',
          async (store, { a }) => {
            const before = await store.findPlace({ ...a, placeId: PLACE_1 });

            await store.addPin({ ...a, pin: pinOf(PIN_1) });

            const next = unplacedPinOf(PIN_1, { address: 'Moved' });

            expect(
              await store.updatePin({ ...a, pin: next, version: 1 })
            ).toEqual(savedAt(next, 2));
            expect(await findPin1(store, a)).not.toHaveProperty('placeId');
            expect(before).toMatchObject({ id: PLACE_1 });
            expect(await store.findPlace({ ...a, placeId: PLACE_1 })).toEqual(
              before
            );
          }
        );

        itRows('gives a Place to a Pin with none', async (store, { a }) => {
          await store.addPin({ ...a, pin: unplacedPinOf(PIN_1) });

          const next = pinOf(PIN_1, { placeId: PLACE_2 });

          expect(
            await store.updatePin({ ...a, pin: next, version: 1 })
          ).toEqual(savedAt(next, 2));
        });

        itRows('gives a new Place to a Pin with none', async (store, { a }) => {
          await store.addPin({ ...a, pin: unplacedPinOf(PIN_1) });

          const saved = await store.updatePinAt({
            ...a,
            pin: unplacedPinOf(PIN_1),
            place: placeOf(PLACE_3, {}),
            version: 1,
          });

          expect(saved.ok && saved.value.placeId).toBe(PLACE_3);
        });

        itRows(
          'ignores a name for a Pin with no Place',
          async (store, { a }) => {
            const pin = unplacedPinOf(PIN_1);

            expect(
              (await store.addPin({ ...a, name: 'Ignored', pin })).ok
            ).toBe(true);
            expect(
              (
                await store.updatePin({
                  ...a,
                  name: 'Ignored',
                  pin,
                  version: 1,
                })
              ).ok
            ).toBe(true);
            expect(await store.listPlaceNames(a)).toEqual([]);
          }
        );

        itRows(
          'refuses an update of a Pin with no Place from another Tree',
          async (store, { a, b }) => {
            await store.addPin({ ...a, pin: unplacedPinOf(PIN_1) });

            await expectNotFound(
              store.updatePin({
                ...b,
                pin: unplacedPinOf(PIN_1, { personId: ID_4 }),
                version: 1,
              })
            );
          }
        );
      });

      // NFR-09
      itPin(
        'refuses an update to a Person or Place of another Tree',
        async (store, { a }) => {
          for (const fields of [{ personId: ID_4 }, { placeId: PLACE_3 }]) {
            await expectNotFound(
              store.updatePin({
                ...a,
                pin: pinOf(PIN_1, fields),
                version: 1,
              })
            );
          }

          expect(await findPin1(store, a)).toEqual(rowAt(pinOf(PIN_1), 1));
        }
      );

      // NFR-03
      itRows(
        'treats an id that is not a UUID as one that matches nothing',
        async (store, { a }) => {
          const { badTree } = malformedScopes(a);
          const badId = { ...pinOf(PIN_1), id: 'nope' } as PinInput;
          const badPerson = { ...pinOf(PIN_1), personId: 'nope' } as PinInput;
          const badPlace = { ...pinOf(PIN_1), placeId: 'nope' } as PinInput;

          expect(
            await store.findPin({ ...a, pinId: 'nope' as PinId })
          ).toBeUndefined();

          for (const [scope, pin] of [
            [a, badId],
            [a, badPerson],
            [a, badPlace],
            [badTree, pinOf(PIN_1)],
          ] as const) {
            await expectNotFound(store.addPin({ ...scope, pin }));
            await expectNotFound(
              store.updatePin({ ...scope, pin, version: 1 })
            );
          }

          expect(await findPin1(store, a)).toBeUndefined();
        }
      );

      // PIN-02
      itRows('keeps one Pin for an id in either case', async (store, { a }) => {
        const upper = PIN_1.toUpperCase();

        // A cast skips the schema, which makes the id lower case first.
        await store.addPin({
          ...a,
          pin: { ...pinOf(PIN_1), id: upper } as PinInput,
        });
        await store.addPin({
          ...a,
          pin: pinOf(PIN_1, { eventType: 'death' }),
        });

        expect(
          (await store.findPin({ ...a, pinId: upper as PinId }))?.eventType
        ).toBe('residence');
      });

      // PIN-02
      itRows(
        'gives the Person and Place of a Pin in lower case',
        async (store, { a }) => {
          // A cast skips the schema, which makes each id lower case first.
          const upper = {
            ...pinOf(PIN_1),
            personId: ID_2.toUpperCase(),
            placeId: PLACE_2.toUpperCase(),
          } as PinInput;
          const expected = pinOf(PIN_1, { personId: ID_2, placeId: PLACE_2 });

          expect(await store.addPin({ ...a, pin: upper })).toEqual(
            savedAt(expected, 1)
          );
          expect(
            await store.updatePin({ ...a, pin: upper, version: 1 })
          ).toEqual(savedAt(expected, 2));
        }
      );

      // NFR-09
      itConflictsOnBadVersion(withPin, (store, a, version) =>
        store.updatePin({ ...a, pin: pinOf(PIN_1), version })
      );

      // NFR-09
      itRows(
        'returns copies that a caller may change',
        async (store, { a }) => {
          const input = pinOf(PIN_1);
          const added = await store.addPin({ ...a, pin: input });
          const found = await findPin1(store, a);

          for (const copy of [added.ok && added.value, found, input]) {
            if (copy) {
              copy.date.date1 = '1900';
            }
          }

          expect((await findPin1(store, a))?.date.date1).toBe('1850');
        }
      );

      describe('day query and list', () => {
        const pinIdOf = (n: number) =>
          `01900000-0000-7000-b000-${String(n).padStart(12, '0')}` as PinId;

        type Scope = Awaited<ReturnType<typeof withRows>>['a'];

        const idsOn = async (store: TreeStore, scope: Scope, day: string) =>
          (await store.listPinsOn({ ...scope, day: toDay(day) })).map(
            pin => pin.id
          );

        /** Saves the Pin of `date` for `personId` and gives its id. */
        const pinned = async (
          store: TreeStore,
          scope: Scope,
          n: number,
          date: string,
          personId: PersonId = ID_1
        ) => {
          await store.addPin({
            ...scope,
            pin: pinOf(pinIdOf(n), { date, personId }),
          });

          return pinIdOf(n);
        };

        /** Saves one Pin more than the cap, from the last id to the first. */
        const addPastCap = async (
          store: TreeStore,
          scope: Scope,
          fields: Record<string, unknown>
        ) => {
          for (let n = MAX_PINS; n >= 0; n -= 1) {
            await store.addPin({ ...scope, pin: pinOf(pinIdOf(n), fields) });
          }
        };

        /** `withRows`, with Person 2 born in 1830 and dead in 1860. */
        const withLifeOfTwo = async (store: TreeStore) => {
          const trees = await withRows(store);

          await store.updatePerson({
            ...trees.a,
            person: personOf(ID_2, { birth: '1830', death: '1860' }),
            version: 1,
          });

          return trees;
        };

        /** `withLifeOfTwo`, with Person 3 born in 1900. */
        const withLives = async (store: TreeStore) => {
          const trees = await withLifeOfTwo(store);

          await store.updatePerson({
            ...trees.a,
            person: personOf(ID_3, { birth: '1900' }),
            version: 1,
          });

          return trees;
        };
        const itLives = itWith(withLives);

        // PIN-04
        itRows(
          'returns a Pin on the days of its date and no other',
          async (store, { a }) => {
            const range = await pinned(store, a, 1, 'FROM 1840 TO 1855');
            const between = await pinned(store, a, 2, 'BET 1848 AND 1852');

            expect(await idsOn(store, a, '1850-06-01')).toEqual([
              range,
              between,
            ]);
            expect(await idsOn(store, a, '1860-06-01')).toEqual([]);
            expect(await idsOn(store, a, '1852-12-31')).toEqual([
              range,
              between,
            ]);
            expect(await idsOn(store, a, '1853-01-01')).toEqual([range]);
          }
        );

        // PIN-04
        itLives(
          'clips a Pin by the birth and death of its Person',
          async (store, { a }) => {
            const after = await pinned(store, a, 1, 'AFT 1850', ID_2);
            const before = await pinned(store, a, 2, 'BEF 1850', ID_2);
            const open = await pinned(store, a, 3, 'AFT 1850', ID_1);
            const late = await pinned(store, a, 4, 'FROM 1840 TO 1855', ID_3);

            expect(await idsOn(store, a, '1865-01-01')).toEqual([open]);
            expect(await idsOn(store, a, '1855-01-01')).toEqual([after, open]);
            expect(await idsOn(store, a, '1820-01-01')).toEqual([]);
            expect(await idsOn(store, a, '1840-01-01')).toEqual([before]);
            expect(await idsOn(store, a, '1900-01-01')).toEqual([open]);

            for (const year of ['1840', '1850', '1855', '1900', '1910']) {
              expect(await idsOn(store, a, `${year}-01-01`)).not.toContain(
                late
              );
            }
          }
        );

        // PIN-04
        itRows(
          'uses a death that is added after the Pin is saved',
          async (store, { a }) => {
            const id = await pinned(store, a, 1, 'AFT 1850');

            expect(await idsOn(store, a, '1900-01-01')).toEqual([id]);

            await store.updatePerson({
              ...a,
              person: personOf(ID_1, { death: '1860' }),
              version: 1,
            });

            expect(await idsOn(store, a, '1900-01-01')).toEqual([]);
            expect(await idsOn(store, a, '1855-01-01')).toEqual([id]);
          }
        );

        // PIN-04
        itRows(
          'returns three Pins at one Place, each with that Place',
          async (store, { a }) => {
            for (const [n, personId] of [ID_1, ID_2, ID_3].entries()) {
              await pinned(store, a, n + 1, 'FROM 1840 TO 1855', personId);
            }

            const found = await store.listPinsOn({
              ...a,
              day: toDay('1850-01-01'),
            });

            expect(found.map(pin => pin.placeId)).toEqual([
              PLACE_1,
              PLACE_1,
              PLACE_1,
            ]);
            expect(found.map(pin => pin.personId)).toEqual([ID_1, ID_2, ID_3]);
          }
        );

        // PIN-06
        itRows('lists each Pin with its span', async (store, { a }) => {
          await store.updatePerson({
            ...a,
            person: personOf(ID_2, { death: '1860' }),
            version: 1,
          });

          const id = await pinned(store, a, 1, 'AFT 1850', ID_2);
          const listed = await store.listPins(a);

          expectIds(listed, [id]);
          expect(listed[0]).toMatchObject({
            date: pinOf(id, { date: 'AFT 1850' }).date,
            version: 1,
          });
          expect(isCurrentOn(listed[0].span, toDay('1855-01-01'))).toBe(true);
          expect(isCurrentOn(listed[0].span, toDay('1865-01-01'))).toBe(false);
        });

        // PIN-04, PIN-06
        itLives(
          'holds a day in the list span if and only if the day query returns the Pin',
          async (store, { a }) => {
            let n = 0;

            for (const personId of [ID_1, ID_2, ID_3]) {
              for (const date of [
                'AFT 1850',
                'BEF 1850',
                'FROM 1840 TO 1855',
                '1850',
              ]) {
                n += 1;
                await pinned(store, a, n, date, personId);
              }
            }

            const listed = await store.listPins(a);
            const days = new Set<number>();

            for (let year = 1800; year <= 1910; year += 1) {
              days.add(toDay(`${year}-01-01`));
            }

            for (const { span } of listed) {
              days.add(span.validFrom);
              days.add(span.validFrom - 1);
              days.add(span.validTo! - 1);
              days.add(span.validTo!);
            }

            expect(listed).toHaveLength(12);

            for (const day of days) {
              const found = await store.listPinsOn({ ...a, day: asDay(day) });

              expect(found.map(pin => pin.id)).toEqual(
                listed
                  .filter(({ span }) => isCurrentOn(span, asDay(day)))
                  .map(pin => pin.id)
              );
            }
          }
        );

        // NFR-09
        itRows(
          'returns no Pins for another Account’s Tree or an id that is not a UUID',
          async (store, { a, b, cross }) => {
            await pinned(store, a, 1, 'FROM 1840 TO 1855');

            const day = toDay('1850-01-01');
            const { bad, badTree } = malformedScopes(a);

            for (const scope of [
              ...refusedScopes({ a, cross }),
              bad,
              badTree,
            ]) {
              expect(await store.listPins(scope)).toEqual([]);
              expect(await store.listPinsOn({ ...scope, day })).toEqual([]);
            }

            expect(await store.listPins(a)).toHaveLength(1);
            expect(await store.listPins(b)).toEqual([]);
          }
        );

        // EXP-05
        itWith(withLifeOfTwo)(
          'lists the Pins of one Person with their spans, ordered by id',
          async (store, { a }) => {
            const late = await pinned(store, a, 2, 'AFT 1850', ID_2);
            const early = await pinned(store, a, 1, 'BEF 1850', ID_2);

            await pinned(store, a, 3, '1850', ID_1);

            const listed = await store.listPersonPins({
              ...a,
              personId: ID_2,
            });

            expectIds(listed, [early, late]);
            expect(listed.every(pin => pin.personId === ID_2)).toBe(true);
            expect(listed[0].span).toEqual({
              validFrom: toDay('1830-01-01'),
              validTo: toDay('1850-01-01'),
            });
            expect(
              await store.listPersonPins({ ...a, personId: ID_3 })
            ).toEqual([]);
          }
        );

        // NFR-09
        itRows(
          'lists no Pins of a Person for another Account’s Tree or an id that is not a UUID',
          async (store, { a, b, cross }) => {
            await pinned(store, a, 1, '1850', ID_1);

            const { bad, badTree } = malformedScopes(a);

            for (const scope of [
              ...refusedScopes({ a, cross }),
              bad,
              badTree,
            ]) {
              expect(
                await store.listPersonPins({ ...scope, personId: ID_1 })
              ).toEqual([]);
            }

            expect(
              await store.listPersonPins({ ...a, personId: ID_1 })
            ).toHaveLength(1);
            expect(
              await store.listPersonPins({ ...b, personId: ID_1 })
            ).toEqual([]);
          }
        );

        // NFR-09
        itRows(
          'lists no more than the cap of one Person’s Pins, ordered by id',
          async (store, { a }) => {
            await addPastCap(store, a, { date: '1850', personId: ID_1 });

            const listed = await store.listPersonPins({
              ...a,
              personId: ID_1,
            });

            expectCapped(listed, MAX_PINS, pinIdOf);
          },
          300_000
        );

        // NFR-09
        itRows(
          'lists no more than the cap, ordered by id',
          async (store, { a }) => {
            await addPastCap(store, a, { date: '1850' });

            const listed = await store.listPins(a);
            const found = await store.listPinsOn({
              ...a,
              day: toDay('1850-06-01'),
            });

            // NFR-04: the pages have no total cap.
            await expectPaged<PinId>(
              after => store.pagePins({ ...a, after }),
              idsUpTo(MAX_PINS + 1, pinIdOf)
            );

            for (const rows of [listed, found]) {
              expectCapped(rows, MAX_PINS, pinIdOf);
            }
          },
          300_000
        );
      });
    });

    describe('export pages', () => {
      const idOf = (n: number, group: string) =>
        `01900000-0000-7000-${group}-${String(n).padStart(12, '0')}`;
      const idsOf = (count: number, group: string) =>
        idsUpTo(count, n => idOf(n, group));
      const PLACE_PAGES = ['pagePlaces', 'pagePlaceNames', 'pagePins'] as const;

      // NFR-04
      itTwoTrees(
        'pages 2,001 Persons, each once, with no total cap',
        async (store, { a }) => {
          const ids = idsOf(MAX_LISTED + 1, '8000');

          for (const id of ids) {
            await store.addPerson({ ...a, person: personOf(id, {}) });
          }

          await expectPaged<PersonId>(
            after => store.pagePersons({ ...a, after }),
            ids
          );
        },
        60_000
      );

      // NFR-04
      itTwoTrees(
        'pages more Relationships than one page holds, each once',
        async (store, { a }) => {
          const ids = idsOf(PAGE_SIZE + 1, '9000');

          await store.addPerson({ ...a, person: personOf(ID_1, {}) });
          await store.addPerson({ ...a, person: personOf(ID_2, {}) });

          for (const id of ids) {
            await store.addRelationship({
              ...a,
              relationship: parentOf(id, ID_1, ID_2),
            });
          }

          await expectPaged<RelationshipId>(
            after => store.pageRelationships({ ...a, after }),
            ids
          );
        },
        60_000
      );

      // NFR-04
      itTwoTrees(
        'gives an empty first page for a Tree with no rows',
        async (store, { a }) => {
          await expectNoRows(store, ['pagePersons', 'pageRelationships'], [a]);
        }
      );

      // NFR-10
      itTwoTrees(
        'gives an empty page to an Account that may not access the Tree',
        async (store, { a, cross }) => {
          await store.addPerson({ ...a, person: personOf(ID_1, {}) });
          await store.addPerson({ ...a, person: personOf(ID_2, {}) });
          await store.addRelationship({
            ...a,
            relationship: parentOf(REL_1, ID_1, ID_2),
          });

          await expectNoRows(
            store,
            ['pagePersons', 'pageRelationships'],
            refusedScopes({ a, cross })
          );
        }
      );

      /** Saves a Place with one name. */
      const savePlaceNamed = async (
        store: TreeStore,
        scope: TreeScope,
        id: string,
        names: { name: string }[] = [{ name: 'Port Elizabeth' }]
      ) => {
        await store.addPlace({ ...scope, place: placeOf(id, {}) });
        await store.replacePlaceNames({
          ...scope,
          ...placeNamesInputSchema.parse({ names, placeId: id }),
          version: 1,
        });
      };

      // NFR-04
      itTwoTrees(
        'pages more named Places than one page holds, each once',
        async (store, { a }) => {
          const ids = idsOf(PAGE_SIZE + 1, 'a100');

          for (const id of ids) {
            await savePlaceNamed(store, a, id);
          }

          await expectPaged<PlaceId>(
            async after =>
              (await store.pagePlaceNames({ ...a, after })).map(row => ({
                id: row.placeId,
              })),
            ids
          );
        },
        60_000
      );

      // D2
      itTwoTrees(
        'counts only a Place with a name in a page of Place names',
        async (store, { a }) => {
          for (let n = 0; n <= PAGE_SIZE; n += 1) {
            await store.addPlace({ ...a, place: placeOf(idOf(n, 'a200'), {}) });
          }

          await savePlaceNamed(store, a, idOf(PAGE_SIZE + 1, 'a200'));

          expect(
            (await store.pagePlaceNames(a)).map(row => row.placeId)
          ).toEqual([idOf(PAGE_SIZE + 1, 'a200')]);
        },
        60_000
      );

      itTwoTrees(
        'keeps the names of one Place in one row, as listPlaceNames gives them',
        async (store, { a }) => {
          await savePlaceNamed(store, a, PLACE_1, [
            { name: 'Port Elizabeth' },
            { name: 'Gqeberha' },
            { name: 'Algoa Bay' },
          ]);
          await savePlaceNamed(store, a, PLACE_2);

          const page = await store.pagePlaceNames(a);

          expect(page).toHaveLength(2);
          expect(page).toEqual(await store.listPlaceNames(a));
          expect(page[0].names).toHaveLength(3);
        }
      );

      itTwoTrees(
        'pages Places in the order of their id, after an id',
        async (store, { a }) => {
          await addPlaces(store, a, [PLACE_2, PLACE_1, PLACE_3]);

          expectIds(await store.pagePlaces(a), [PLACE_1, PLACE_2, PLACE_3]);
          expectIds(await store.pagePlaces({ ...a, after: PLACE_1 }), [
            PLACE_2,
            PLACE_3,
          ]);
        }
      );

      // PIN-04, PIN-10
      itTwoTrees(
        'pages Pins with the span of listPins, and a Pin with no Place has no Place id',
        async (store, { a }) => {
          await store.addPerson({
            ...a,
            person: personOf(ID_1, { death: '1860' }),
          });
          await store.addPlace({ ...a, place: placeOf(PLACE_1, {}) });
          await store.addPin({ ...a, pin: pinOf(PIN_1, { date: '1900' }) });
          await store.addPin({ ...a, pin: unplacedPinOf(PIN_2) });

          const page = await store.pagePins(a);

          expect(page).toEqual(await store.listPins(a));
          expectIds(page, [PIN_1, PIN_2]);
          expect('placeId' in page[1]).toBe(false);
          expectIds(await store.pagePins({ ...a, after: PIN_1 }), [PIN_2]);
        }
      );

      // NFR-04
      itTwoTrees(
        'gives an empty first page of Places, Place names and Pins for a Tree with none',
        async (store, { a }) => {
          await expectNoRows(store, PLACE_PAGES, [a]);
        }
      );

      // NFR-10
      itTwoTrees(
        'gives an empty page of Places, Place names and Pins to an Account that may not access the Tree',
        async (store, { a, cross }) => {
          await store.addPerson({ ...a, person: personOf(ID_1, {}) });
          await savePlaceNamed(store, a, PLACE_1);
          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          const { bad, badTree } = malformedScopes(a);

          await expectNoRows(store, PLACE_PAGES, [
            ...refusedScopes({ a, cross }),
            bad,
            badTree,
            { ...a, after: 'nope' as never },
          ]);
        }
      );

      // NFR-03
      itTwoTrees(
        'gives an empty page for an id that is not a UUID',
        async (store, { a }) => {
          await store.addPerson({ ...a, person: personOf(ID_1, {}) });

          const { bad, badTree } = malformedScopes(a);

          await expectNoRows(
            store,
            ['pagePersons', 'pageRelationships'],
            [bad, badTree, { ...a, after: 'nope' as never }]
          );
        }
      );
    });

    describe('openTree', () => {
      /** Opens as a signed-in Account; `at` is the clock when opening. */
      const openAs = async (
        store: TreeStore,
        accountId: AccountId,
        treeId?: string,
        at = NOW
      ) => {
        const sessions = memorySessions();
        const token = await startSession(sessions, () => NOW, {
          accountId,
          email: 'x@example.test',
        });

        return openTree({ now: () => at, sessions, store }, token, treeId);
      };

      /** Two Trees, and Tree A opened as its own Account. Throws if the open is refused. */
      const openOwnTree = async (store: TreeStore, at = NOW) => {
        const { a } = await twoTrees(store);
        const opened = await openAs(store, a.accountId, a.treeId, at);

        if (!opened.ok) {
          throw new Error('setup failed');
        }

        return { a, ...opened.value };
      };

      /** Two Trees, each opened as its own Account. Throws if either open is refused. */
      const openBothAccounts = async (store: TreeStore) => {
        const { a, b } = await twoTrees(store);
        const asA = await openAs(store, a.accountId, a.treeId);
        const asB = await openAs(store, b.accountId, b.treeId);

        if (!asA.ok || !asB.ok) {
          throw new Error('setup failed');
        }

        return { a, asA, asB, b };
      };
      const itOwnTree = itWith(openOwnTree);
      const itBothAccounts = itWith(openBothAccounts);

      /** What opening Tree A as its own Account returns. */
      const ownTreeOpened = (a: TreeScope) => ({
        ok: true,
        value: expect.objectContaining({
          tree: { id: a.treeId, name: 'Tree A' },
          viewer: { accountId: a.accountId },
        }),
      });

      // NFR-09, NFR-10
      itTwoTrees(
        'opens the signed-in Account’s own Tree for that Viewer',
        async (store, { a }) => {
          expect(await openAs(store, a.accountId, a.treeId)).toEqual(
            ownTreeOpened(a)
          );
        }
      );

      // NFR-10
      itTwoTrees(
        'opens the Account’s Tree when no id is given',
        async (store, { a }) => {
          expect(await openAs(store, a.accountId)).toEqual(ownTreeOpened(a));
        }
      );

      // PPL-01, NFR-10
      itOwnTree(
        'gives each Person a living status from the death date and the deceased mark',
        async (store, { persons }) => {
          const created = await persons.create(personOf(ID_1, {}));

          await persons.create(personOf(ID_2, { death: '1900' }));
          await persons.create(personOf(ID_3, { deceased: true }));

          expect(created.ok && created.value.living).toBe(true);
          expect((await persons.get(ID_2))?.living).toBe(false);
          expect((await persons.get(ID_3))?.living).toBe(false);
          expect((await persons.list()).map(p => p.living)).toEqual([
            true,
            false,
            false,
          ]);
        }
      );

      // PPL-01, NFR-10
      it('counts a Person born more than 110 years before today as not living', async () => {
        await withStore(async store => {
          const { persons } = await openOwnTree(
            store,
            new Date('2026-12-05T00:00:00Z')
          );

          const cases: [PersonId, Record<string, unknown>, boolean][] = [
            [ID_1, { birth: '1700' }, false],
            [ID_2, { birth: 'BEF 1900' }, false],
            [ID_3, { birth: 'ABT 1915' }, true],
            [ID_4, { birth: '1990' }, true],
            [ID_5 as PersonId, {}, true],
            [ID_6, { birth: '1990', deceased: true }, false],
          ];

          for (const [id, fields] of cases) {
            await persons.create(personOf(id, fields));
          }

          for (const [id, , living] of cases) {
            expect((await persons.get(id))?.living).toBe(living);
          }

          expect(
            (await persons.list()).map(person => person.living).sort()
          ).toEqual(cases.map(([, , living]) => living).sort());
        });
      });

      // PPL-01
      itOwnTree(
        'updates through the group, and refuses a stale version',
        async (store, { persons }) => {
          await persons.create(personOf(ID_1, {}));

          const first = await persons.update(
            personOf(ID_1, { deceased: true }),
            1
          );

          expect(first.ok && [first.value.version, first.value.living]).toEqual(
            [2, false]
          );
          expect(
            await persons.update(personOf(ID_1, { deceased: false }), 1)
          ).toEqual(CONFLICT);
        }
      );

      // NFR-04, NFR-10
      itOwnTree(
        'pages Persons with their living status, and Relationships',
        async (store, { persons, relationships }) => {
          await persons.create(personOf(ID_1, {}));
          await persons.create(personOf(ID_2, { deceased: true }));
          await relationships.create(parentOf(REL_1, ID_1, ID_2));

          expect((await persons.page()).map(p => [p.id, p.living])).toEqual([
            [ID_1, true],
            [ID_2, false],
          ]);
          expectIds(await persons.page(ID_1), [ID_2]);
          expectIds(await relationships.page(), [REL_1]);
          expect(await relationships.page(REL_1 as RelationshipId)).toEqual([]);
        }
      );

      // NFR-04, NFR-10
      itOwnTree(
        'pages Places, Place names and Pins through the groups',
        async (store, { persons, pins, places }) => {
          await persons.create(personOf(ID_1, {}));
          await places.create(placeOf(PLACE_1, {}));
          await places.create(placeOf(PLACE_2, {}));
          await places.saveNames(
            placeNamesInputSchema.parse({
              names: [{ name: 'Gqeberha' }],
              placeId: PLACE_2,
            }),
            1
          );
          await pins.create(pinOf(PIN_1, { placeId: PLACE_1 }));

          expectIds(await places.page(), [PLACE_1, PLACE_2]);
          expectIds(await places.page(PLACE_1), [PLACE_2]);
          expect((await places.pageNames()).map(row => row.placeId)).toEqual([
            PLACE_2,
          ]);
          expect(await places.pageNames(PLACE_2)).toEqual([]);

          const [pin] = await pins.page();

          expect([pin.id, pin.span]).toEqual([
            PIN_1,
            (await pins.list())[0].span,
          ]);
          expect(await pins.page(PIN_1)).toEqual([]);
        }
      );

      describe('relationships', () => {
        /** Opens Tree A with Persons 1 to 5. */
        const openWithPersons = async (store: TreeStore) => {
          const groups = await openOwnTree(store);

          for (const id of [ID_1, ID_2, ID_3, ID_4, ID_5]) {
            await groups.persons.create(personOf(id, {}));
          }

          return groups;
        };

        /** `openWithPersons`, with Persons 1 and 2 as the parents of Person 4. */
        const openWithParents = async (store: TreeStore) => {
          const groups = await openWithPersons(store);

          await groups.relationships.create(parentOf(REL_1, ID_1, ID_4));
          await groups.relationships.create(parentOf(REL_2, ID_2, ID_4));

          return groups;
        };
        const itOpenPersons = itWith(openWithPersons);
        const itOpenParents = itWith(openWithParents);

        /** The write gives `error`, and the list stays the same. */
        const expectNoChange = async (
          relationships: RelationshipGroup,
          write: () => Promise<unknown>,
          error: string
        ) => {
          const before = await relationships.list();

          expect(await write()).toEqual({ error, ok: false });
          expect(await relationships.list()).toEqual(before);
        };

        // PPL-02
        itOpenPersons(
          'lists, gets, and saves a Relationship',
          async (store, { relationships }) => {
            const input = parentOf(REL_1, ID_1, ID_2);
            const created = await relationships.create(input);
            const expected = { ...input, version: 1 };

            expect(created).toEqual(savedAt(input, 1));
            expect(await relationships.get(input.id)).toEqual(expected);
            expect(await relationships.list()).toEqual([expected]);
            expect(
              await relationships.get(REL_2 as RelationshipId)
            ).toBeUndefined();
          }
        );

        // PPL-02
        for (const [title, first, second, error] of [
          [
            'refuses a cycle and saves nothing',
            parentOf(REL_1, ID_1, ID_2),
            parentOf(REL_2, ID_2, ID_1),
            'cycle',
          ],
          [
            'refuses spouses added again in the other order',
            spouseOf(REL_1, ID_1, ID_2),
            spouseOf(REL_2, ID_2, ID_1),
            'duplicate',
          ],
        ] as const) {
          itOpenPersons(title, async (store, { relationships }) => {
            await relationships.create(first);
            await expectNoChange(
              relationships,
              () => relationships.create(second),
              error
            );
          });
        }

        // PPL-02
        itOpenParents(
          'refuses a third biological parent, and saves an adoptive one',
          async (store, { relationships }) => {
            await expectNoChange(
              relationships,
              () => relationships.create(parentOf(REL_3, ID_3, ID_4)),
              'third-biological-parent'
            );

            const adoptive = await relationships.create(
              parentOf(REL_3, ID_3, ID_4, 'adoptive')
            );

            expect(adoptive.ok).toBe(true);
            expect(await relationships.list()).toHaveLength(3);
          }
        );

        // PPL-02
        itOpenParents(
          'refuses an update to a third biological parent',
          async (store, { relationships }) => {
            await relationships.create(parentOf(REL_3, ID_3, ID_4, 'adoptive'));

            await expectNoChange(
              relationships,
              () => relationships.update(parentOf(REL_3, ID_3, ID_4), 1),
              'third-biological-parent'
            );
          }
        );

        // PPL-02
        itOpenPersons(
          'refuses a Person as their own spouse',
          async (store, { relationships }) => {
            expect(
              await relationships.create(spouseOf(REL_1, ID_1, ID_1))
            ).toEqual({ error: 'self', ok: false });
            expect(await relationships.list()).toEqual([]);
          }
        );

        // PPL-02
        itOpenPersons(
          'updates a Relationship with the version read, and refuses a stale one',
          async (store, { relationships }) => {
            await relationships.create(parentOf(REL_1, ID_1, ID_2));

            const step = parentOf(REL_1, ID_1, ID_2, 'step');
            const updated = await relationships.update(step, 1);

            expect(updated).toEqual(savedAt(step, 2));
            expect(await relationships.update(step, 1)).toEqual(CONFLICT);
            expect(
              await relationships.update(parentOf(REL_4, ID_1, ID_3), 1)
            ).toEqual(NOT_FOUND);
          }
        );

        // PPL-02
        itOwnTree(
          'lists no more than the cap, and refuses a write when the list is full',
          async (store, { a, persons, relationships }) => {
            for (const id of [ID_1, ID_2, ID_3]) {
              await persons.create(personOf(id, {}));
            }

            // Seeded through the store: the group would refuse a repeated spouse pair.
            const seed = (n: number) =>
              store.addRelationship({
                ...a,
                relationship: spouseOf(
                  n === 0
                    ? REL_1
                    : `01900000-0000-7000-9000-${(0x100000 + n).toString(16).padStart(12, '0')}`,
                  ID_1,
                  ID_2
                ),
              });

            for (let n = 0; n < MAX_RELATIONSHIPS; n += 1) {
              await seed(n);
            }

            const before = await relationships.list();

            expect(before).toHaveLength(MAX_RELATIONSHIPS);
            expect(
              await relationships.create(parentOf(REL_2, ID_1, ID_3))
            ).toEqual({ error: 'tree-full', ok: false });
            expect(
              await relationships.update(spouseOf(REL_1, ID_1, ID_2), 1)
            ).toEqual({ error: 'tree-full', ok: false });
            expect(await relationships.list()).toEqual(before);

            await seed(MAX_RELATIONSHIPS);

            expect(await relationships.list()).toEqual(before);
          },
          120_000
        );

        // NFR-09
        itOpenPersons(
          'gives not-found for a Person outside the Tree',
          async (store, { relationships }) => {
            const outside = '01900000-0000-7000-8000-0000000000ff';

            expect(
              await relationships.create(parentOf(REL_1, ID_1, outside))
            ).toEqual(NOT_FOUND);
            expect(await relationships.list()).toEqual([]);
          }
        );

        // NFR-09
        itBothAccounts(
          'keeps a Relationship of Tree A out of Account B’s Tree',
          async (store, { asA, asB }) => {
            for (const id of [ID_1, ID_2]) {
              await asA.value.persons.create(personOf(id, {}));
            }

            await asA.value.relationships.create(parentOf(REL_1, ID_1, ID_2));

            expect(
              await asB.value.relationships.get(REL_1 as RelationshipId)
            ).toEqual(
              await asB.value.relationships.get(REL_2 as RelationshipId)
            );
            expect(await asB.value.relationships.list()).toEqual([]);
          }
        );
      });

      describe('places and pins', () => {
        /** Opens Tree A with Persons 1 and 2, and Tree B with Person 4 and Place 3. */
        const openBoth = async (store: TreeStore) => {
          const { a, asA, asB } = await openBothAccounts(store);

          for (const id of [ID_1, ID_2]) {
            await asA.value.persons.create(personOf(id, {}));
          }

          await asB.value.persons.create(personOf(ID_4, {}));
          await asB.value.places.create(placeOf(PLACE_3, {}));

          return { a, a2: asA.value, b2: asB.value };
        };

        /** `openBoth`, with Place 1 and Pin 1 in Tree A. */
        const openWithPin = async (store: TreeStore) => {
          const both = await openBoth(store);

          await both.a2.places.create(placeOf(PLACE_1, {}));
          await both.a2.pins.create(pinOf(PIN_1));

          return both;
        };
        const itOpenBoth = itWith(openBoth);
        const itOpenPin = itWith(openWithPin);

        // PIN-06
        itOpenBoth(
          'saves a Place, then a Pin that joins a Person and that Place',
          async (store, { a2 }) => {
            const place = placeOf(PLACE_1, {});
            const pin = pinOf(PIN_1);

            expect(await a2.places.create(place)).toEqual(savedAt(place, 1));
            expect(await a2.pins.create(pin)).toEqual(savedAt(pin, 1));
            expect(await a2.places.get(PLACE_1)).toEqual(rowAt(place, 1));
            expect(await a2.pins.get(PIN_1)).toEqual(rowAt(pin, 1));
            expect(await a2.places.list()).toEqual([{ ...place, version: 1 }]);
            expect(await a2.places.get(PLACE_2)).toBeUndefined();
            expect(await a2.pins.get(PIN_2)).toBeUndefined();
          }
        );

        // PIN-01, PIN-04
        itOpenBoth(
          'creates a Pin at a new Place through the group',
          async (store, { a2 }) => {
            const place = placeOf(PLACE_1, {});
            const pin = pinOf(PIN_1, { date: 'ABT 1850' });
            const saved = await a2.pins.createAt(pin, place);

            expect(saved).toEqual(savedAt(pin, 1));
            expect(await a2.places.get(PLACE_1)).toEqual(rowAt(place, 1));
            expect(await a2.pins.listOn(toDay('1850-06-01'))).toHaveLength(1);
          }
        );

        // NFR-09
        itOpenBoth(
          'gives not-found and saves no Place for a Person of another Tree',
          async (store, { a2 }) => {
            expect(
              await a2.pins.createAt(
                pinOf(PIN_1, { personId: ID_4 }),
                placeOf(PLACE_1, {})
              )
            ).toEqual(NOT_FOUND);
            expect(await a2.places.list()).toEqual([]);
          }
        );

        // PIN-02, PIN-04
        itOpenBoth(
          'updates a Pin at a new Place through the group',
          async (store, { a2 }) => {
            const place = placeOf(PLACE_2, {});
            const pin = pinOf(PIN_1, { date: 'ABT 1850' });

            await a2.places.create(placeOf(PLACE_1, {}));
            await a2.pins.create(pin);

            const next = pinOf(PIN_1, { date: 'FROM 1840 TO 1845' });
            const saved = await a2.pins.updateAt(next, place, 1);

            expect(saved).toEqual({
              ok: true,
              value: { ...next, placeId: PLACE_2, version: 2 },
            });
            expect(await a2.places.get(PLACE_2)).toEqual(rowAt(place, 1));
            expect(await a2.pins.listOn(toDay('1842-06-01'))).toHaveLength(1);
            expect(await a2.pins.listOn(toDay('1850-06-01'))).toHaveLength(0);
          }
        );

        // NFR-09
        itOpenBoth(
          'gives not-found and saves no Place for a Pin that is missing',
          async (store, { a2 }) => {
            expect(
              await a2.pins.updateAt(pinOf(PIN_1), placeOf(PLACE_2, {}), 1)
            ).toEqual(NOT_FOUND);
            expect(await a2.places.list()).toEqual([]);
          }
        );

        // PIN-02
        itOpenPin(
          'adds a Pin to an existing Place and adds no Place',
          async (store, { a2 }) => {
            const second = await a2.pins.create(
              pinOf(PIN_2, { personId: ID_2 })
            );

            expect(second.ok && second.value.placeId).toBe(PLACE_1);
            expect(await a2.places.list()).toHaveLength(1);
            expect((await a2.pins.list()).map(pin => pin.placeId)).toEqual([
              PLACE_1,
              PLACE_1,
            ]);
          }
        );

        // PIN-06
        itOpenPin(
          'updates a Place and a Pin, and refuses a stale version',
          async (store, { a2 }) => {
            const moved = await a2.places.update(
              placeOf(PLACE_1, { latitude: -26.2 }),
              1
            );
            const dated = await a2.pins.update(
              pinOf(PIN_1, { date: '1860' }),
              1
            );

            expect(moved.ok && moved.value.version).toBe(2);
            expect(dated.ok && dated.value.version).toBe(2);
            expect(await a2.places.update(placeOf(PLACE_1, {}), 1)).toEqual(
              CONFLICT
            );
            expect(await a2.pins.update(pinOf(PIN_1), 1)).toEqual(CONFLICT);
          }
        );

        // EXP-04, NFR-10
        itOpenBoth(
          'saves and lists the names of a Place, and refuses a stale version',
          async (store, { a2 }) => {
            const input = placeNamesInputSchema.parse({
              names: [{ name: 'Gqeberha' }],
              placeId: PLACE_1,
            });

            await a2.places.create(placeOf(PLACE_1, {}));

            const saved = await a2.places.saveNames(input, 1);

            expect(saved).toEqual({
              ok: true,
              value: {
                ...placeOf(PLACE_1, {}),
                names: input.names,
                version: 2,
              },
            });
            expect(await a2.places.listNames()).toEqual([
              { names: input.names, placeId: PLACE_1, version: 2 },
            ]);
            expect(await a2.places.saveNames(input, 1)).toEqual(CONFLICT);
          }
        );

        // NFR-09
        itOpenBoth(
          'gives not-found for a Pin whose Person or Place is in another Tree',
          async (store, { a2 }) => {
            await a2.places.create(placeOf(PLACE_1, {}));

            expect(
              await a2.pins.create(pinOf(PIN_1, { personId: ID_4 }))
            ).toEqual(NOT_FOUND);
            expect(
              await a2.pins.create(pinOf(PIN_1, { placeId: PLACE_3 }))
            ).toEqual(NOT_FOUND);
            expect(await a2.pins.list()).toEqual([]);
          }
        );

        // NFR-09
        itOpenBoth(
          'gives not-found when the store refuses a create',
          async (store, { a2 }) => {
            vi.spyOn(store, 'addPlace').mockResolvedValue(NOT_FOUND);

            expect(await a2.places.create(placeOf(PLACE_1, {}))).toEqual(
              NOT_FOUND
            );
          }
        );

        // PIN-04
        itOpenBoth(
          'queries the Pins of a day as the store does',
          async (store, { a, a2 }) => {
            await a2.places.create(placeOf(PLACE_1, {}));
            await a2.pins.create(pinOf(PIN_1, { date: 'FROM 1840 TO 1855' }));
            await a2.pins.create(pinOf(PIN_2, { date: '1900' }));

            const day = toDay('1850-06-01');
            const viaGroup = await a2.pins.listOn(day);

            expectIds(viaGroup, [PIN_1]);
            expect(viaGroup).toEqual(await store.listPinsOn({ ...a, day }));
          }
        );

        // PIN-04
        itOpenPin('lists each Pin with its span', async (store, { a, a2 }) => {
          await a2.pins.create(pinOf(PIN_2, { date: '1900' }));

          const listed = await a2.pins.list();

          expect(listed).toHaveLength(2);
          expect(listed.every(pin => pin.span !== undefined)).toBe(true);
          expect(listed).toEqual(await store.listPins(a));
        });

        // EXP-05
        itOpenPin(
          'lists the Pins of one Person as the store does',
          async (store, { a, a2 }) => {
            await a2.pins.create(pinOf(PIN_2, { date: '1900' }));

            const personId = pinOf(PIN_1).personId;
            const viaGroup = await a2.pins.listOf(personId);

            expectIds(viaGroup, [PIN_1, PIN_2]);
            expect(viaGroup.every(pin => pin.span !== undefined)).toBe(true);
            expect(viaGroup).toEqual(
              await store.listPersonPins({ ...a, personId })
            );
          }
        );

        // NFR-09
        itOpenPin(
          'keeps a Place and a Pin of Tree A out of Account B’s Tree',
          async (store, { b2 }) => {
            expect(await b2.places.get(PLACE_1)).toEqual(
              await b2.places.get(PLACE_2)
            );
            expect(await b2.pins.get(PIN_1)).toEqual(await b2.pins.get(PIN_2));
            expect(await b2.places.list()).toEqual([
              { ...placeOf(PLACE_3, {}), version: 1 },
            ]);
            expect(await b2.pins.list()).toEqual([]);
            expect(await b2.pins.listOn(toDay('1850-06-01'))).toEqual([]);
          }
        );
      });

      // NFR-09
      itOwnTree(
        'gives not-found when the store refuses a create',
        async (store, { persons }) => {
          vi.spyOn(store, 'addPerson').mockResolvedValue(undefined);

          expect(await persons.create(personOf(ID_1, {}))).toEqual(NOT_FOUND);
        }
      );

      // NFR-09
      itBothAccounts(
        'keeps a Person of Tree A out of Account B’s Tree',
        async (store, { asA, asB }) => {
          await asA.value.persons.create(personOf(ID_1, {}));

          expect(await asB.value.persons.get(ID_1)).toEqual(
            await asB.value.persons.get(ID_2)
          );
          expect(await asB.value.persons.list()).toEqual([]);
        }
      );

      // NFR-09, NFR-10
      it('opens a seed Tree with its People and Relationship', async () => {
        const seeded: SeedAccount = {
          id: parseAccountId('00000000-0000-4000-8000-0000000000a2')!,
          issuer: 'test',
          subject: 'seeded',
          trees: [
            {
              id: parseTreeId('00000000-0000-4000-8000-0000000000b2')!,
              name: 'Seeded',
              persons: [
                personOf(ID_1, { givenNames: 'Ana', surname: 'Test' }),
                personOf(ID_2, { givenNames: 'Ben', surname: 'Test' }),
              ],
              relationships: [parentOf(REL_1, ID_1, ID_2)],
            },
          ],
        };

        await withStore(
          async store => {
            const opened = await openAs(store, seeded.id, seeded.trees[0].id);

            if (!opened.ok) {
              throw new Error('setup failed');
            }

            expectIds(await opened.value.persons.list(), [ID_1, ID_2]);
            expect((await opened.value.persons.get(ID_1))?.version).toBe(1);
            expect(await opened.value.relationships.list()).toEqual([
              { ...parentOf(REL_1, ID_1, ID_2), version: 1 },
            ]);
          },
          [seeded]
        );
      });

      // NFR-10
      it('finds nothing for an Account with no Tree', async () => {
        await withStore(
          async store => {
            expect(await openAs(store, NO_TREE.id)).toEqual(NOT_FOUND);
          },
          [NO_TREE]
        );
      });

      // NFR-09
      itTwoTrees(
        'gives Account B the result of a Tree that does not exist',
        async (store, { a, b }) => {
          const cross = await openAs(store, b.accountId, a.treeId);

          expect(cross).toEqual(NOT_FOUND);
          expect(cross).toEqual(await openAs(store, b.accountId, MISSING_TREE));
        }
      );

      // NFR-03
      it.each([
        ['no token', undefined],
        ['a forged token', 'x'.repeat(43)],
        ['a malformed token', 'nope'],
      ])(
        'returns nothing for %s, without asking the store',
        async (_what, token) => {
          await withStore(async store => {
            const { a } = await twoTrees(store);
            const findTree = vi.spyOn(store, 'findTree');
            const findTrees = vi.spyOn(store, 'findTrees');
            const deps = { now: () => NOW, sessions: memorySessions(), store };

            expect(await openTree(deps, token, a.treeId)).toEqual(NOT_FOUND);
            expect(await openTree(deps, token)).toEqual(NOT_FOUND);
            expect(findTree).not.toHaveBeenCalled();
            expect(findTrees).not.toHaveBeenCalled();
          });
        }
      );

      // NFR-03
      itTwoTrees(
        'returns nothing for an expired token, without asking the store',
        async (store, { a }) => {
          const findTree = vi.spyOn(store, 'findTree');
          const later = new Date(NOW.getTime() + 31 * 86_400_000);

          expect(await openAs(store, a.accountId, a.treeId, later)).toEqual(
            NOT_FOUND
          );
          expect(findTree).not.toHaveBeenCalled();
        }
      );

      // NFR-03
      itTwoTrees(
        'returns nothing when the session store is down',
        async (store, { a }) => {
          const sessions = memorySessions();

          sessions.find = async () => {
            throw new Error('down');
          };

          expect(
            await openTree(
              { now: () => NOW, sessions, store },
              'x'.repeat(43),
              a.treeId
            )
          ).toEqual(NOT_FOUND);
        }
      );

      // NFR-03
      itTwoTrees(
        'treats a malformed id as not found, without asking the store',
        async (store, { a }) => {
          const findTree = vi.spyOn(store, 'findTree');

          expect(await openAs(store, a.accountId, 'not-a-uuid')).toEqual(
            NOT_FOUND
          );
          expect(findTree).not.toHaveBeenCalled();
        }
      );
    });
  });
};
