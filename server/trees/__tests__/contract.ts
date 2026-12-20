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

export const NOT_FOUND = { error: 'not-found', ok: false };
const NO_TREE: SeedAccount = {
  id: parseAccountId('00000000-0000-4000-8000-0000000000a1')!,
  issuer: 'test',
  subject: 'no-tree',
  trees: [],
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
    it('treats another Account’s Tree as a Tree that does not exist', async () => {
      await withStore(async store => {
        const a = await store.addAccount({
          issuer: 'test',
          subject: 'a',
          treeName: 'Tree A',
        });
        const b = await store.addAccount({
          issuer: 'test',
          subject: 'b',
          treeName: 'Tree B',
        });

        if (!a.ok || !b.ok) {
          throw new Error('setup failed');
        }

        const cross = await store.findTree({
          accountId: b.value.accountId,
          treeId: a.value.treeId,
        });
        const missing = await store.findTree({
          accountId: b.value.accountId,
          treeId: MISSING_TREE,
        });

        expect(cross).toBeUndefined();
        expect(cross).toEqual(missing);
        expect(
          await store.findTree({
            accountId: MISSING_ACCOUNT,
            treeId: a.value.treeId,
          })
        ).toBeUndefined();
      });
    });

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
        const added = await store.addAccount({
          issuer: 'test',
          subject: 'a',
          treeName: 'Tree A',
        });

        if (!added.ok) {
          throw new Error('setup failed');
        }

        expect(await store.findAccount('test', 'a')).toEqual({
          id: added.value.accountId,
        });
        expect(await store.findAccount('other', 'a')).toBeUndefined();
        expect(await store.findAccount('test', 'b')).toBeUndefined();
      });
    });

    // NFR-03
    it('finds only the Trees of the Account asked about', async () => {
      await withStore(async store => {
        const a = await store.addAccount({
          issuer: 'test',
          subject: 'a',
          treeName: 'Tree A',
        });
        const b = await store.addAccount({
          issuer: 'test',
          subject: 'b',
          treeName: 'Tree B',
        });

        if (!a.ok || !b.ok) {
          throw new Error('setup failed');
        }

        expect(await store.findTrees(a.value.accountId)).toEqual([
          { id: a.value.treeId, name: 'Tree A' },
        ]);
        expect(await store.findTrees(b.value.accountId)).toEqual([
          { id: b.value.treeId, name: 'Tree B' },
        ]);
        expect(await store.findTrees(MISSING_ACCOUNT)).toEqual([]);
      });
    });

    // NFR-03
    it('treats an id that is not a UUID as one that matches nothing', async () => {
      await withStore(async store => {
        const added = await store.addAccount({
          issuer: 'test',
          subject: 'a',
          treeName: 'Tree A',
        });

        if (!added.ok) {
          throw new Error('setup failed');
        }

        expect(await store.findTrees(MALFORMED_ACCOUNT)).toEqual([]);
        expect(
          await store.findTree({
            accountId: MALFORMED_ACCOUNT,
            treeId: added.value.treeId,
          })
        ).toBeUndefined();
        expect(
          await store.findTree({
            accountId: added.value.accountId,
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

    const twoTrees = async (store: TreeStore) => {
      const a = await store.addAccount({
        issuer: 'test',
        subject: 'a',
        treeName: 'Tree A',
      });
      const b = await store.addAccount({
        issuer: 'test',
        subject: 'b',
        treeName: 'Tree B',
      });

      if (!a.ok || !b.ok) {
        throw new Error('setup failed');
      }

      return { a: a.value, b: b.value };
    };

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

    describe('persons', () => {
      // PPL-01
      it('reads back every field of a Person born ABT 1850', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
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

          expect(person.birth?.qualifier).toBe('ABT');
          expect(await store.addPerson({ ...a, person })).toEqual({
            ...person,
            version: 1,
          });
          expect(await store.findPerson({ ...a, personId: ID_1 })).toEqual({
            ...person,
            version: 1,
          });
          expect(await store.listPersons(a)).toEqual([
            { ...person, version: 1 },
          ]);
        });
      });

      // PPL-01
      it('saves a Person with no sex as unknown', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const saved = await store.addPerson({
            ...a,
            person: personOf(ID_1, {}),
          });

          expect(saved?.sex).toBe('U');
          expect(saved?.birth).toBeUndefined();
        });
      });

      // PPL-01
      it('leaves out the dates that a Person does not have', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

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
        });
      });

      // NFR-09
      it('gives Account B the result of a Person that does not exist', async () => {
        await withStore(async store => {
          const { a, b } = await twoTrees(store);

          await store.addPerson({ ...a, person: personOf(ID_1, {}) });

          const cross = { accountId: b.accountId, treeId: a.treeId };
          const missing = { ...a, personId: ID_2 };

          expect(await store.findPerson({ ...cross, personId: ID_1 })).toEqual(
            await store.findPerson(missing)
          );
          expect(await store.listPersons(cross)).toEqual([]);
          expect(
            await store.addPerson({ ...cross, person: personOf(ID_2, {}) })
          ).toBeUndefined();
          expect(
            await store.updatePerson({
              ...cross,
              person: personOf(ID_1, { surname: 'Taken' }),
              version: 1,
            })
          ).toEqual({ error: 'not-found', ok: false });
          expect(await store.listPersons(a)).toHaveLength(1);
          expect(
            (await store.findPerson({ ...a, personId: ID_1 }))?.surname
          ).toBe('');
        });
      });

      // NFR-09
      it('keeps the same id apart in two Trees', async () => {
        await withStore(async store => {
          const { a, b } = await twoTrees(store);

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
        });
      });

      // NFR-09
      it('ignores a repeated create with the same id', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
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
        });
      });

      // NFR-09
      it('updates with the version read, and refuses a stale one', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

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
          expect(await update('Stale', 1)).toEqual({
            error: 'conflict',
            ok: false,
          });
          expect(await update('Gone', 1, ID_2)).toEqual({
            error: 'not-found',
            ok: false,
          });
          expect(
            (await store.findPerson({ ...a, personId: ID_1 }))?.surname
          ).toBe('New');
        });
      });

      // PPL-01
      it('removes a date that an update leaves out', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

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
        });
      });

      // NFR-09
      it('lists by surname, given names, then id', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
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

          expect((await store.listPersons(a)).map(p => p.id)).toEqual([
            ID_4,
            ID_2,
            ID_1,
            ID_3,
          ]);
        });
      });

      // PPL-01
      it('lists no more than the cap', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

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
        });
      }, 60_000);

      // NFR-03
      it('treats an id that is not a UUID as one that matches nothing', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const bad = { accountId: MALFORMED_ACCOUNT, treeId: a.treeId };
          const badTree = { accountId: a.accountId, treeId: MALFORMED_TREE };

          expect(await store.listPersons(bad)).toEqual([]);
          expect(await store.listPersons(badTree)).toEqual([]);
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
          expect(
            await store.updatePerson({
              ...a,
              person: { ...personOf(ID_1, {}), id: 'nope' as PersonId },
              version: 1,
            })
          ).toEqual({ error: 'not-found', ok: false });
        });
      });

      // PPL-01
      it('keeps one Person for an id in either case', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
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
        });
      });

      // NFR-09
      it.each([0, 1.5, Number.NaN, 2 ** 31, -1])(
        'gives conflict for the version %s',
        async version => {
          await withStore(async store => {
            const { a } = await twoTrees(store);

            await store.addPerson({ ...a, person: personOf(ID_1, {}) });

            expect(
              await store.updatePerson({
                ...a,
                person: personOf(ID_1, { surname: 'New' }),
                version,
              })
            ).toEqual({ error: 'conflict', ok: false });
          });
        }
      );

      // NFR-09
      it('returns copies that a caller may change', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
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
        });
      });

      // NFR-09
      it('lists names in code-point order', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          await store.addPerson({
            ...a,
            person: personOf(ID_1, { surname: '\u{1D504}' }),
          });
          await store.addPerson({
            ...a,
            person: personOf(ID_2, { surname: 'Ａ' }),
          });

          // U+FF21 (bytes EF BC A1) sorts before U+1D504 (bytes F0 9D 94 84).
          expect((await store.listPersons(a)).map(p => p.id)).toEqual([
            ID_2,
            ID_1,
          ]);
        });
      });
    });

    describe('relationships', () => {
      /** Two Trees; Tree A holds Persons 1 to 3 and Tree B holds Person 4. */
      const withPersons = async (store: TreeStore) => {
        const trees = await twoTrees(store);

        for (const id of [ID_1, ID_2, ID_3]) {
          await store.addPerson({ ...trees.a, person: personOf(id, {}) });
        }

        await store.addPerson({ ...trees.b, person: personOf(ID_4, {}) });

        return trees;
      };

      // PPL-02
      it('reads back a spouse married ABT 1870 and divorced 1885', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);
          const relationship = spouseOf(REL_1, ID_1, ID_2, {
            divorce: '1885',
            marriage: 'ABT 1870',
          });
          const expected = { ...relationship, version: 1 };

          expect(relationship).toMatchObject({
            divorce: { date1: '1885' },
            marriage: { qualifier: 'ABT' },
          });
          expect(await store.addRelationship({ ...a, relationship })).toEqual({
            ok: true,
            value: expected,
          });
          expect(
            await store.findRelationship({
              ...a,
              relationshipId: relationship.id,
            })
          ).toEqual(expected);
          expect(await store.listRelationships(a)).toEqual([expected]);
        });
      });

      // PPL-02
      it('reads back a parent with its subtype and no dates', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);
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
        });
      });

      // PPL-02
      it('leaves out the marriage and the divorce that a spouse does not have', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);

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
        });
      });

      // NFR-09
      it('refuses a Relationship that joins Persons of two Trees', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);

          for (const relationship of [
            parentOf(REL_1, ID_1, ID_4),
            parentOf(REL_1, ID_4, ID_1),
            spouseOf(REL_1, ID_1, ID_4),
            parentOf(REL_1, ID_1, '01900000-0000-7000-8000-0000000000ff'),
          ]) {
            expect(await store.addRelationship({ ...a, relationship })).toEqual(
              NOT_FOUND
            );
          }

          expect(await store.listRelationships(a)).toEqual([]);
        });
      });

      // NFR-09
      it('gives Account B the result of a Relationship that does not exist', async () => {
        await withStore(async store => {
          const { a, b } = await withPersons(store);

          await store.addRelationship({
            ...a,
            relationship: parentOf(REL_1, ID_1, ID_2),
          });

          const cross = { accountId: b.accountId, treeId: a.treeId };

          expect(
            await store.findRelationship({
              ...cross,
              relationshipId: REL_1 as RelationshipId,
            })
          ).toEqual(
            await store.findRelationship({
              ...a,
              relationshipId: REL_2 as RelationshipId,
            })
          );
          expect(await store.listRelationships(cross)).toEqual([]);
          expect(
            await store.addRelationship({
              ...cross,
              relationship: parentOf(REL_2, ID_2, ID_3),
            })
          ).toEqual(NOT_FOUND);
          expect(
            await store.updateRelationship({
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
          ).toEqual(NOT_FOUND);
          expect(await store.listRelationships(a)).toHaveLength(1);
        });
      });

      // NFR-09
      it('keeps the same id apart in two Trees', async () => {
        await withStore(async store => {
          const { a, b } = await withPersons(store);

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
        });
      });

      // NFR-09
      it('ignores a repeated add with the same id', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);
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
        });
      });

      // PPL-02
      it('updates the subtype with the version read, and refuses a stale one', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);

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
          const updated = await store.updateRelationship({
            ...a,
            relationship: step,
            version: 1,
          });

          expect(updated).toEqual({ ok: true, value: { ...step, version: 2 } });
          expect(
            await store.updateRelationship({
              ...a,
              relationship: parentOf(REL_1, ID_1, ID_2),
              version: 1,
            })
          ).toEqual({ error: 'conflict', ok: false });
          expect(
            (await store.findRelationship({ ...a, relationshipId: step.id }))
              ?.version
          ).toBe(2);
          expect(
            await store.updateRelationship({
              ...a,
              relationship: parentOf(REL_2, ID_1, ID_2),
              version: 1,
            })
          ).toEqual(NOT_FOUND);
        });
      });

      // PPL-02
      it('updates the dates, and removes one that an update leaves out', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);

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

          expect(updated).toEqual({ ok: true, value: { ...next, version: 2 } });
          expect(updated.ok && updated.value).not.toHaveProperty('divorce');
        });
      });

      // PPL-02
      it('refuses an update that names other Persons or another type', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);

          await store.addRelationship({
            ...a,
            relationship: parentOf(REL_1, ID_1, ID_2),
          });

          for (const relationship of [
            parentOf(REL_1, ID_1, ID_3),
            parentOf(REL_1, ID_2, ID_1),
            spouseOf(REL_1, ID_1, ID_2),
          ]) {
            expect(
              await store.updateRelationship({ ...a, relationship, version: 1 })
            ).toEqual(NOT_FOUND);
          }

          expect(
            (
              await store.findRelationship({
                ...a,
                relationshipId: REL_1 as RelationshipId,
              })
            )?.version
          ).toBe(1);
        });
      });

      // NFR-09
      it('lists by id', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);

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

          expect((await store.listRelationships(a)).map(r => r.id)).toEqual([
            REL_1,
            REL_2,
            REL_3,
          ]);
        });
      });

      // NFR-03
      it('treats an id that is not a UUID as one that matches nothing', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);
          const bad = { accountId: MALFORMED_ACCOUNT, treeId: a.treeId };
          const badTree = { accountId: a.accountId, treeId: MALFORMED_TREE };
          const badId = {
            ...parentOf(REL_1, ID_1, ID_2),
            id: 'nope',
          } as RelationshipInput;
          const badPerson = {
            ...parentOf(REL_1, ID_1, ID_2),
            childId: 'nope',
          } as RelationshipInput;

          expect(await store.listRelationships(bad)).toEqual([]);
          expect(await store.listRelationships(badTree)).toEqual([]);
          expect(
            await store.findRelationship({
              ...a,
              relationshipId: 'nope' as RelationshipId,
            })
          ).toBeUndefined();

          for (const relationship of [badId, badPerson]) {
            expect(await store.addRelationship({ ...a, relationship })).toEqual(
              NOT_FOUND
            );
            expect(
              await store.updateRelationship({ ...a, relationship, version: 1 })
            ).toEqual(NOT_FOUND);
          }

          expect(
            await store.addRelationship({
              ...badTree,
              relationship: parentOf(REL_1, ID_1, ID_2),
            })
          ).toEqual(NOT_FOUND);
          expect(await store.listRelationships(a)).toEqual([]);
        });
      });

      // PPL-02
      it('keeps one Relationship for an id in either case', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);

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
        });
      });

      // NFR-09
      it.each([0, 1.5, Number.NaN, 2 ** 31, -1])(
        'gives conflict for the version %s',
        async version => {
          await withStore(async store => {
            const { a } = await withPersons(store);

            await store.addRelationship({
              ...a,
              relationship: parentOf(REL_1, ID_1, ID_2),
            });

            expect(
              await store.updateRelationship({
                ...a,
                relationship: parentOf(REL_1, ID_1, ID_2),
                version,
              })
            ).toEqual({ error: 'conflict', ok: false });
          });
        }
      );

      // NFR-09
      it('returns copies that a caller may change', async () => {
        await withStore(async store => {
          const { a } = await withPersons(store);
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
        });
      });
    });

    describe('places', () => {
      // PIN-02
      it('reads back a Place at -33.925839, 18.423300 with its precision', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const place = placeOf(PLACE_1, {
            latitude: -33.925_839,
            longitude: 18.4233,
            precision: 'suburb',
          });
          const expected = { ...place, version: 1 };

          expect(await store.addPlace({ ...a, place })).toEqual({
            ok: true,
            value: expected,
          });
          expect(await store.findPlace({ ...a, placeId: place.id })).toEqual(
            expected
          );
          expect(await store.listPlaces(a)).toEqual([expected]);
        });
      });

      // NFR-09
      it('gives Account B the result of a Place that does not exist', async () => {
        await withStore(async store => {
          const { a, b } = await twoTrees(store);

          await store.addPlace({ ...a, place: placeOf(PLACE_1, {}) });

          const cross = { accountId: b.accountId, treeId: a.treeId };

          expect(await store.findPlace({ ...cross, placeId: PLACE_1 })).toEqual(
            await store.findPlace({ ...a, placeId: PLACE_2 })
          );
          expect(await store.listPlaces(cross)).toEqual([]);
          expect(
            await store.addPlace({ ...cross, place: placeOf(PLACE_2, {}) })
          ).toEqual(NOT_FOUND);
          expect(
            await store.updatePlace({
              ...cross,
              place: placeOf(PLACE_1, { latitude: 1 }),
              version: 1,
            })
          ).toEqual(NOT_FOUND);
          expect(await store.listPlaces(a)).toHaveLength(1);
          expect((await store.listPlaces(a))[0]).toMatchObject({
            latitude: LATITUDE,
          });
        });
      });

      // NFR-09
      it('keeps the same id apart in two Trees', async () => {
        await withStore(async store => {
          const { a, b } = await twoTrees(store);

          await store.addPlace({ ...a, place: placeOf(PLACE_1, {}) });
          await store.addPlace({
            ...b,
            place: placeOf(PLACE_1, { latitude: 10 }),
          });

          expect((await store.listPlaces(a))[0]).toMatchObject({
            latitude: LATITUDE,
          });
          expect((await store.listPlaces(b))[0].latitude).toBe(10);
        });
      });

      // NFR-09
      it('ignores a repeated add with the same id', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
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
        });
      });

      // PIN-02
      it('updates with the version read, and refuses a stale one', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          await store.addPlace({ ...a, place: placeOf(PLACE_1, {}) });

          const next = placeOf(PLACE_1, {
            latitude: -26.2,
            longitude: 28.04,
            precision: 'town',
          });

          expect(
            await store.updatePlace({ ...a, place: next, version: 1 })
          ).toEqual({ ok: true, value: { ...next, version: 2 } });

          const stale = placeOf(PLACE_1, { latitude: 5 });

          expect(
            await store.updatePlace({ ...a, place: stale, version: 1 })
          ).toEqual({ error: 'conflict', ok: false });
          expect(await store.findPlace({ ...a, placeId: PLACE_1 })).toEqual({
            ...next,
            version: 2,
          });
          expect(
            await store.updatePlace({
              ...a,
              place: placeOf(PLACE_2, {}),
              version: 1,
            })
          ).toEqual(NOT_FOUND);
        });
      });

      // NFR-09
      it('lists by id', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          for (const id of [PLACE_3, PLACE_1, PLACE_2]) {
            await store.addPlace({ ...a, place: placeOf(id, {}) });
          }

          expect((await store.listPlaces(a)).map(p => p.id)).toEqual([
            PLACE_1,
            PLACE_2,
            PLACE_3,
          ]);
        });
      });

      // NFR-09
      it('lists no more than the cap, ordered by id', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const idOf = (n: number) =>
            `01900000-0000-7000-a000-${String(n).padStart(12, '0')}`;

          for (let n = MAX_PLACES; n >= 0; n -= 1) {
            await store.addPlace({ ...a, place: placeOf(idOf(n), {}) });
          }

          const listed = await store.listPlaces(a);

          expect(listed).toHaveLength(MAX_PLACES);
          expect(listed[0].id).toBe(idOf(0));
          expect(listed[MAX_PLACES - 1].id).toBe(idOf(MAX_PLACES - 1));

          // NFR-04: the pages have no total cap.
          expect(
            await readAll<PlaceId>(after => store.pagePlaces({ ...a, after }))
          ).toEqual(Array.from({ length: MAX_PLACES + 1 }, (_, n) => idOf(n)));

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
        });
      }, 120_000);

      // NFR-03
      it('treats an id that is not a UUID as one that matches nothing', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const bad = { accountId: MALFORMED_ACCOUNT, treeId: a.treeId };
          const badTree = { accountId: a.accountId, treeId: MALFORMED_TREE };
          const badId = { ...placeOf(PLACE_1, {}), id: 'nope' } as PlaceInput;

          expect(await store.listPlaces(bad)).toEqual([]);
          expect(await store.listPlaces(badTree)).toEqual([]);
          expect(
            await store.findPlace({ ...a, placeId: 'nope' as PlaceId })
          ).toBeUndefined();
          expect(await store.addPlace({ ...a, place: badId })).toEqual(
            NOT_FOUND
          );
          expect(
            await store.updatePlace({ ...a, place: badId, version: 1 })
          ).toEqual(NOT_FOUND);
          expect(
            await store.addPlace({ ...badTree, place: placeOf(PLACE_1, {}) })
          ).toEqual(NOT_FOUND);
          expect(await store.listPlaces(a)).toEqual([]);
        });
      });

      // NFR-09
      it('keeps one Place for an id in either case', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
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
        });
      });

      // NFR-09
      it.each([0, 1.5, Number.NaN, 2 ** 31, -1])(
        'gives conflict for the version %s',
        async version => {
          await withStore(async store => {
            const { a } = await twoTrees(store);

            await store.addPlace({ ...a, place: placeOf(PLACE_1, {}) });

            expect(
              await store.updatePlace({
                ...a,
                place: placeOf(PLACE_1, {}),
                version,
              })
            ).toEqual({ error: 'conflict', ok: false });
          });
        }
      );

      // NFR-09
      it('returns copies that a caller may change', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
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
        });
      });
    });

    describe('place names', () => {
      const namesInput = (
        placeId: string,
        names: { from?: string; name: string; to?: string }[]
      ) => placeNamesInputSchema.parse({ names, placeId });
      const PE = { name: 'Port Elizabeth', to: '2021' };
      const GQEBERHA = { from: '2021', name: 'Gqeberha' };

      const withPlace = async (store: TreeStore) => {
        const trees = await twoTrees(store);

        await store.addPlace({ ...trees.a, place: placeOf(PLACE_1, {}) });

        return trees;
      };

      // EXP-04
      it('lists the names of a Place with no From first, then by From, name and To', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);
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
        });
      });

      // EXP-04
      it('puts a name with a To before the same name with none, whatever the input order', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);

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
        });
      });

      // EXP-04
      it('gives both names with their dates, Port Elizabeth first', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);
          const input = namesInput(PLACE_1, [GQEBERHA, PE]);

          await store.replacePlaceNames({ ...a, ...input, version: 1 });

          expect(await store.listPlaceNames(a)).toEqual([
            {
              names: [input.names[1], input.names[0]],
              placeId: PLACE_1,
              version: 2,
            },
          ]);
        });
      });

      // EXP-04: a save with this version conflicts if the names changed after the read.
      it('lists the Place version that it read with the names', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);

          await store.replacePlaceNames({
            ...a,
            ...namesInput(PLACE_1, [PE]),
            version: 1,
          });

          expect((await store.listPlaceNames(a))[0].version).toBe(2);

          await store.updatePlace({
            ...a,
            place: placeOf(PLACE_1, {}),
            version: 2,
          });

          expect((await store.listPlaceNames(a))[0].version).toBe(3);
        });
      });

      // EXP-04: the dialog takes its rows and its version from this one read.
      it('finds the names of one Place with the version of the same read', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);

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
        });
      });

      // EXP-04
      it('finds no names for a missing Place, another Tree or an id that is not a UUID', async () => {
        await withStore(async store => {
          const { a, b } = await withPlace(store);

          expect(
            await store.findPlaceNames({ ...a, placeId: PLACE_2 })
          ).toBeUndefined();
          expect(
            await store.findPlaceNames({ ...b, placeId: PLACE_1 })
          ).toBeUndefined();
          expect(
            await store.findPlaceNames({ ...a, placeId: 'nope' as PlaceId })
          ).toBeUndefined();
        });
      });

      // EXP-04
      it('finds no names for a Place in a Tree of another Account', async () => {
        await withStore(async store => {
          const { a, b } = await withPlace(store);
          const cross = { accountId: b.accountId, treeId: a.treeId };

          expect(
            await store.findPlaceNames({ ...cross, placeId: PLACE_1 })
          ).toBeUndefined();
          expect(await store.listPlaceNames(cross)).toEqual([]);
        });
      });

      // EXP-04
      it('leaves out the From and the To that a name does not have', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);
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
        });
      });

      // EXP-04
      it('saves a name that starts and ends in one year', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);
          const input = namesInput(PLACE_1, [
            { from: '1850', name: 'A', to: '1850' },
          ]);
          const saved = await store.replacePlaceNames({
            ...a,
            ...input,
            version: 1,
          });

          expect(saved.ok).toBe(true);
        });
      });

      // EXP-04
      it('saves two names with the same text and other dates', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);
          const input = namesInput(PLACE_1, [
            { name: 'Same', to: '1900' },
            { from: '1950', name: 'Same' },
          ]);

          await store.replacePlaceNames({ ...a, ...input, version: 1 });

          expect((await store.listPlaceNames(a))[0].names).toEqual(input.names);
        });
      });

      // EXP-04
      it('returns the Place with its names at the next version', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);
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
        });
      });

      // EXP-04
      it('replaces the names, and a save with no names leaves the Place with none', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);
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
        });
      });

      // EXP-04
      it('gives conflict for an old version and changes nothing', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);

          await store.replacePlaceNames({
            ...a,
            ...namesInput(PLACE_1, [PE]),
            version: 1,
          });

          for (const version of [1, 0, 1.5, Number.NaN, 2 ** 31, -1]) {
            expect(
              await store.replacePlaceNames({
                ...a,
                ...namesInput(PLACE_1, [{ name: 'New' }]),
                version,
              })
            ).toEqual({ error: 'conflict', ok: false });
          }

          expect(
            (await store.listPlaceNames(a))[0].names.map(n => n.name)
          ).toEqual(['Port Elizabeth']);
          expect(
            (await store.findPlace({ ...a, placeId: PLACE_1 }))?.version
          ).toBe(2);
        });
      });

      // NFR-09
      it('gives not-found for a missing Place, another Tree and an id that is not a UUID', async () => {
        await withStore(async store => {
          const { a, b } = await withPlace(store);
          const input = namesInput(PLACE_1, [PE]);
          const cross = { accountId: b.accountId, treeId: a.treeId };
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
            expect(await store.replacePlaceNames(attempt)).toEqual(NOT_FOUND);
          }

          expect(await store.listPlaceNames(a)).toEqual([]);
          expect(
            (await store.findPlace({ ...a, placeId: PLACE_1 }))?.version
          ).toBe(1);
        });
      });

      // NFR-09, NFR-10
      it('lists the names of one Tree only, and none for an Account without access', async () => {
        await withStore(async store => {
          const { a, b } = await withPlace(store);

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
        });
      });

      // EXP-04
      it('lists only Places with a name', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);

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
      });

      // EXP-04
      it('returns copies that a caller may change', async () => {
        await withStore(async store => {
          const { a } = await withPlace(store);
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
        });
      });
    });

    describe('pins', () => {
      /** Two Trees; Tree A holds Persons 1 to 3 and Places 1 and 2. Tree B holds Person 4 and Place 3. */
      const withRows = async (store: TreeStore) => {
        const trees = await twoTrees(store);

        for (const id of [ID_1, ID_2, ID_3]) {
          await store.addPerson({ ...trees.a, person: personOf(id, {}) });
        }

        for (const id of [PLACE_1, PLACE_2]) {
          await store.addPlace({ ...trees.a, place: placeOf(id, {}) });
        }

        await store.addPerson({ ...trees.b, person: personOf(ID_4, {}) });
        await store.addPlace({ ...trees.b, place: placeOf(PLACE_3, {}) });

        return trees;
      };

      // PIN-02, PIN-04
      it('reads back every field of a Pin dated ABT 1850', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
          const pin = pinOf(PIN_1, {
            address: '1 Test Street',
            date: 'ABT 1850',
            eventType: 'baptism',
            notes: 'Synthetic.',
            sources: 'Synthetic register.',
          });
          const expected = { ...pin, version: 1 };

          expect(pin.date.qualifier).toBe('ABT');
          expect(await store.addPin({ ...a, pin })).toEqual({
            ok: true,
            value: expected,
          });
          expect(await store.findPin({ ...a, pinId: PIN_1 })).toEqual(expected);
        });
      });

      // PIN-06
      it('saves three Persons pinned to one Place', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          for (const [pinId, personId] of [
            [PIN_1, ID_1],
            [PIN_2, ID_2],
            [PIN_3, ID_3],
          ]) {
            const added = await store.addPin({
              ...a,
              pin: pinOf(pinId, { personId }),
            });

            expect(added.ok).toBe(true);
          }

          for (const pinId of [PIN_1, PIN_2, PIN_3]) {
            expect((await store.findPin({ ...a, pinId }))?.placeId).toBe(
              PLACE_1
            );
          }
        });
      });

      // PIN-01, PIN-02
      it('saves a new Place and its Pin in one step', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
          const place = placeOf(PLACE_3, { precision: 'farm' });
          const pin = pinOf(PIN_1, { placeId: PLACE_3 });

          expect(await store.addPinAt({ ...a, pin, place })).toEqual({
            ok: true,
            value: { ...pin, version: 1 },
          });
          expect(await store.findPlace({ ...a, placeId: PLACE_3 })).toEqual({
            ...place,
            version: 1,
          });
          expect(await store.findPin({ ...a, pinId: PIN_1 })).toEqual({
            ...pin,
            version: 1,
          });
        });
      });

      // PIN-01
      it('joins the Pin to the new Place, whatever its placeId says', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
          const saved = await store.addPinAt({
            ...a,
            pin: pinOf(PIN_1, { placeId: PLACE_1 }),
            place: placeOf(PLACE_4, {}),
          });

          expect(saved.ok && saved.value.placeId).toBe(PLACE_4);
        });
      });

      // PIN-01
      it('saves no Place when the Pin is refused', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          expect(
            await store.addPinAt({
              ...a,
              pin: pinOf(PIN_1, { personId: ID_4 }),
              place: placeOf(PLACE_4, {}),
            })
          ).toEqual(NOT_FOUND);
          expect(
            await store.findPlace({ ...a, placeId: PLACE_4 })
          ).toBeUndefined();
          expect(await store.listPlaces(a)).toHaveLength(2);
          expect(await store.findPin({ ...a, pinId: PIN_1 })).toBeUndefined();
        });
      });

      // PIN-01
      it('keeps a Place that was saved before a refused Pin', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          expect(
            await store.addPinAt({
              ...a,
              pin: pinOf(PIN_1, { personId: ID_4 }),
              place: placeOf(PLACE_1, {}),
            })
          ).toEqual(NOT_FOUND);
          expect(
            (await store.findPlace({ ...a, placeId: PLACE_1 }))?.version
          ).toBe(1);
        });
      });

      // NFR-09
      it('saves nothing for another Account’s Tree or a bad Place id', async () => {
        await withStore(async store => {
          const { a, b } = await withRows(store);
          const cross = { accountId: b.accountId, treeId: a.treeId };

          expect(
            await store.addPinAt({
              ...cross,
              pin: pinOf(PIN_1),
              place: placeOf(PLACE_4, {}),
            })
          ).toEqual(NOT_FOUND);
          expect(
            await store.addPinAt({
              ...a,
              pin: pinOf(PIN_1),
              place: { ...placeOf(PLACE_4, {}), id: 'not-a-uuid' as PlaceId },
            })
          ).toEqual(NOT_FOUND);
          expect(await store.listPlaces(a)).toHaveLength(2);
          expect(await store.listPlaces(b)).toHaveLength(1);
          expect(await store.listPins(a)).toEqual([]);
        });
      });

      // NFR-09
      it('saves and names nothing for a named Pin at a Place that cannot be saved', async () => {
        await withStore(async store => {
          const { a, b } = await withRows(store);
          const cross = { accountId: b.accountId, treeId: a.treeId };
          const places = [
            [cross, placeOf(PLACE_4, {})],
            [a, { ...placeOf(PLACE_4, {}), id: 'not-a-uuid' as PlaceId }],
          ] as const;

          for (const [scope, place] of places) {
            expect(
              await store.addPinAt({
                ...scope,
                name: 'Named',
                pin: pinOf(PIN_1),
                place,
              })
            ).toEqual(NOT_FOUND);
            expect(
              await store.updatePinAt({
                ...scope,
                name: 'Named',
                pin: pinOf(PIN_1),
                place,
                version: 1,
              })
            ).toEqual(NOT_FOUND);
          }

          expect(await store.listPlaceNames(a)).toEqual([]);
          expect(await store.listPins(a)).toEqual([]);
        });
      });

      // PIN-01
      it('saves one Pin and one Place for a repeat of the same ids', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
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
        });
      });

      const RIET = { name: 'Rietfontein' };
      const versionOf = async (store: TreeStore, a: TreeScope, id: PlaceId) =>
        (await store.findPlace({ ...a, placeId: id }))?.version;
      const namesOf = async (store: TreeStore, a: TreeScope) =>
        (await store.listPlaceNames(a)).map(({ names, placeId, version }) => ({
          names,
          placeId,
          version,
        }));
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
      it('saves a new Place with its name at version 1, and its Pin', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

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
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_4, version: 1 },
          ]);
          expect((await store.findPin({ ...a, pinId: PIN_1 }))?.placeId).toBe(
            PLACE_4
          );
        });
      });

      // EXP-04, PIN-01: M3.3.13 D5
      it('saves no Place, name or Pin when a new Place’s Pin is refused', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          expect(
            await store.addPinAt({
              ...a,
              name: 'Rietfontein',
              pin: pinOf(PIN_1, { personId: ID_4 }),
              place: placeOf(PLACE_4, {}),
            })
          ).toEqual(NOT_FOUND);
          expect(await store.listPlaces(a)).toHaveLength(2);
          expect(await namesOf(store, a)).toEqual([]);
          expect(await store.listPins(a)).toEqual([]);
        });
      });

      // EXP-04: M3.3.13 D5
      it('keeps the names of a Place saved before, and returns the Pin of a repeat', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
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
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_4, version: 1 },
          ]);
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
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_4, version: 1 },
          ]);
          expect(await versionOf(store, a, PLACE_1)).toBe(1);
        });
      });

      // EXP-04: M3.3.13 D5
      it('names a Place with no names with the Pin, and raises its version by 1', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
          const pin = pinOf(PIN_1);

          expect(
            await store.addPin({ ...a, name: 'Rietfontein', pin })
          ).toEqual({ ok: true, value: { ...pin, version: 1 } });
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_1, version: 2 },
          ]);
        });
      });

      // EXP-04: M3.3.13 D5
      it('gives conflict for a Place with names, and changes nothing', async () => {
        await withStore(async store => {
          const { a } = await withNamedPlace(store);
          const before = await namesOf(store, a);

          expect(
            await store.addPin({ ...a, name: 'Rietfontein', pin: pinOf(PIN_1) })
          ).toEqual({ error: 'conflict', ok: false });
          expect(await namesOf(store, a)).toEqual(before);
          expect(await versionOf(store, a, PLACE_1)).toBe(2);
          expect(await store.findPin({ ...a, pinId: PIN_1 })).toBeUndefined();
        });
      });

      // EXP-04: M3.3.13 D5
      it('saves no name when the Pin is refused', async () => {
        await withStore(async store => {
          const { a, b } = await withRows(store);
          const cross = { accountId: b.accountId, treeId: a.treeId };

          expect(
            await store.addPin({
              ...a,
              name: 'Rietfontein',
              pin: pinOf(PIN_1, { personId: ID_4 }),
            })
          ).toEqual(NOT_FOUND);
          expect(
            await store.addPin({
              ...a,
              name: 'Rietfontein',
              pin: pinOf(PIN_1, { placeId: PLACE_3 }),
            })
          ).toEqual(NOT_FOUND);
          expect(
            await store.addPin({
              ...cross,
              name: 'Rietfontein',
              pin: pinOf(PIN_1),
            })
          ).toEqual(NOT_FOUND);
          expect(
            await store.addPin({
              ...a,
              name: 'Rietfontein',
              pin: { ...pinOf(PIN_1), placeId: 'not-a-uuid' as PlaceId },
            })
          ).toEqual(NOT_FOUND);
          expect(await namesOf(store, a)).toEqual([]);
          expect(await versionOf(store, a, PLACE_1)).toBe(1);
          expect(await store.listPins(a)).toEqual([]);
        });
      });

      // EXP-04: M3.3.13 D5
      it('names the Place when it updates a Pin, and gives conflict for a named Place', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          const pin = pinOf(PIN_1, { eventType: 'death' });

          expect(
            await store.updatePin({
              ...a,
              name: 'Rietfontein',
              pin,
              version: 1,
            })
          ).toEqual({ ok: true, value: { ...pin, version: 2 } });
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_1, version: 2 },
          ]);
          expect(
            await store.updatePin({
              ...a,
              name: 'Other',
              pin: pinOf(PIN_1),
              version: 2,
            })
          ).toEqual({ error: 'conflict', ok: false });
          expect((await store.findPin({ ...a, pinId: PIN_1 }))?.version).toBe(
            2
          );
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_1, version: 2 },
          ]);
        });
      });

      // EXP-04: M3.3.13 D5
      it('saves no name for a stale update', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          expect(
            await store.updatePin({
              ...a,
              name: 'Rietfontein',
              pin: pinOf(PIN_1),
              version: 5,
            })
          ).toEqual({ error: 'conflict', ok: false });
          expect(await namesOf(store, a)).toEqual([]);
          expect(await versionOf(store, a, PLACE_1)).toBe(1);
        });
      });

      // EXP-04: M3.3.13 D5
      it('moves a Pin to a new Place with its name', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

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
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_4, version: 1 },
          ]);
          expect(
            await store.updatePinAt({
              ...a,
              name: 'Other',
              pin: pinOf(PIN_1),
              place: placeOf(PLACE_2, {}),
              version: 9,
            })
          ).toEqual({ error: 'conflict', ok: false });
          expect(await namesOf(store, a)).toEqual([
            { names: [RIET], placeId: PLACE_4, version: 1 },
          ]);
        });
      });

      // PIN-02
      it('moves a Pin to a new Place and keeps the old Place with the other Pins', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          for (const [pinId, personId] of [
            [PIN_1, ID_1],
            [PIN_2, ID_2],
            [PIN_3, ID_3],
          ]) {
            await store.addPin({ ...a, pin: pinOf(pinId, { personId }) });
          }

          const place = placeOf(PLACE_4, { precision: 'farm' });
          const pin = pinOf(PIN_1, { eventType: 'death', placeId: PLACE_1 });

          expect(
            await store.updatePinAt({ ...a, pin, place, version: 1 })
          ).toEqual({
            ok: true,
            value: { ...pin, placeId: PLACE_4, version: 2 },
          });
          expect(await store.findPlace({ ...a, placeId: PLACE_4 })).toEqual({
            ...place,
            version: 1,
          });
          expect(await store.findPlace({ ...a, placeId: PLACE_1 })).toEqual({
            ...placeOf(PLACE_1, {}),
            version: 1,
          });

          const placed = (await store.listPins(a)).map(saved => saved.placeId);

          expect(placed.sort()).toEqual([PLACE_1, PLACE_1, PLACE_4]);
        });
      });

      // PIN-02
      it('saves no Place when the update is refused', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
          const place = placeOf(PLACE_4, {});

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          expect(
            await store.updatePinAt({
              ...a,
              pin: pinOf(PIN_1, { personId: ID_4 }),
              place,
              version: 1,
            })
          ).toEqual(NOT_FOUND);
          expect(
            await store.updatePinAt({
              ...a,
              pin: pinOf(PIN_2),
              place,
              version: 1,
            })
          ).toEqual(NOT_FOUND);
          expect(
            await store.findPlace({ ...a, placeId: PLACE_4 })
          ).toBeUndefined();
          expect((await store.findPin({ ...a, pinId: PIN_1 }))?.version).toBe(
            1
          );
        });
      });

      // PIN-02
      it('gives conflict for a stale version and saves no Place', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          expect(
            await store.updatePinAt({
              ...a,
              pin: pinOf(PIN_1),
              place: placeOf(PLACE_4, {}),
              version: 2,
            })
          ).toEqual({ error: 'conflict', ok: false });
          expect(
            await store.findPlace({ ...a, placeId: PLACE_4 })
          ).toBeUndefined();
        });
      });

      // PIN-02
      it('gives conflict for a repeat of a saved update and saves no second Place', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
          const input = {
            ...a,
            pin: pinOf(PIN_1),
            place: placeOf(PLACE_4, {}),
            version: 1,
          };

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          expect((await store.updatePinAt(input)).ok).toBe(true);
          expect(await store.updatePinAt(input)).toEqual({
            error: 'conflict',
            ok: false,
          });
          expect(await store.listPlaces(a)).toHaveLength(3);
          expect((await store.findPin({ ...a, pinId: PIN_1 }))?.version).toBe(
            2
          );
        });
      });

      // NFR-09
      it('refuses another Account’s Tree and a bad Place id', async () => {
        await withStore(async store => {
          const { a, b } = await withRows(store);
          const cross = { accountId: b.accountId, treeId: a.treeId };

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          expect(
            await store.updatePinAt({
              ...cross,
              pin: pinOf(PIN_1),
              place: placeOf(PLACE_4, {}),
              version: 1,
            })
          ).toEqual(NOT_FOUND);
          expect(
            await store.updatePinAt({
              ...a,
              pin: pinOf(PIN_1),
              place: { ...placeOf(PLACE_4, {}), id: 'not-a-uuid' as PlaceId },
              version: 1,
            })
          ).toEqual(NOT_FOUND);
          expect(await store.listPlaces(a)).toHaveLength(2);
          expect((await store.findPin({ ...a, pinId: PIN_1 }))?.version).toBe(
            1
          );
        });
      });

      // NFR-09
      it('saves a new Place in the own Tree for the id of a Place in another Tree', async () => {
        await withStore(async store => {
          const { a, b } = await withRows(store);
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
        });
      });

      // NFR-09
      it('refuses a Pin whose Person or Place is in another Tree', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          for (const fields of [
            { personId: ID_4 },
            { placeId: PLACE_3 },
            { personId: '01900000-0000-7000-8000-0000000000ff' },
            { placeId: '01900000-0000-7000-a000-0000000000ff' },
          ]) {
            expect(
              await store.addPin({ ...a, pin: pinOf(PIN_1, fields) })
            ).toEqual(NOT_FOUND);
          }

          expect(await store.findPin({ ...a, pinId: PIN_1 })).toBeUndefined();
        });
      });

      // NFR-09
      it('gives Account B the result of a Pin that does not exist', async () => {
        await withStore(async store => {
          const { a, b } = await withRows(store);

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          const cross = { accountId: b.accountId, treeId: a.treeId };

          expect(await store.findPin({ ...cross, pinId: PIN_1 })).toEqual(
            await store.findPin({ ...a, pinId: PIN_2 })
          );
          expect(await store.addPin({ ...cross, pin: pinOf(PIN_2) })).toEqual(
            NOT_FOUND
          );
          expect(
            await store.updatePin({
              ...cross,
              pin: pinOf(PIN_1, { eventType: 'death' }),
              version: 1,
            })
          ).toEqual(NOT_FOUND);
          expect((await store.findPin({ ...a, pinId: PIN_1 }))?.eventType).toBe(
            'residence'
          );
          expect(await store.findPin({ ...a, pinId: PIN_2 })).toBeUndefined();
        });
      });

      // NFR-09
      it('keeps the same id apart in two Trees', async () => {
        await withStore(async store => {
          const { a, b } = await withRows(store);

          await store.addPin({ ...a, pin: pinOf(PIN_1) });
          await store.addPin({
            ...b,
            pin: pinOf(PIN_1, {
              eventType: 'death',
              personId: ID_4,
              placeId: PLACE_3,
            }),
          });

          expect((await store.findPin({ ...a, pinId: PIN_1 }))?.eventType).toBe(
            'residence'
          );
          expect((await store.findPin({ ...b, pinId: PIN_1 }))?.eventType).toBe(
            'death'
          );
        });
      });

      // NFR-09
      it('ignores a repeated add with the same id', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
          const first = await store.addPin({ ...a, pin: pinOf(PIN_1) });
          const again = await store.addPin({
            ...a,
            pin: pinOf(PIN_1, { eventType: 'death', personId: ID_2 }),
          });

          expect(again).toEqual(first);
          expect(await store.findPin({ ...a, pinId: PIN_1 })).toEqual(
            first.ok && first.value
          );
        });
      });

      // PIN-02
      it('updates with the version read, and refuses a stale one', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          const next = pinOf(PIN_1, {
            address: 'New',
            date: 'MAR 1851',
            eventType: 'burial',
            personId: ID_2,
            placeId: PLACE_2,
          });

          expect(
            await store.updatePin({ ...a, pin: next, version: 1 })
          ).toEqual({ ok: true, value: { ...next, version: 2 } });
          expect(
            await store.updatePin({
              ...a,
              pin: pinOf(PIN_1, { eventType: 'death' }),
              version: 1,
            })
          ).toEqual({ error: 'conflict', ok: false });
          expect(await store.findPin({ ...a, pinId: PIN_1 })).toEqual({
            ...next,
            version: 2,
          });
          expect(
            await store.updatePin({ ...a, pin: pinOf(PIN_2), version: 1 })
          ).toEqual(NOT_FOUND);
        });
      });

      // PIN-10
      describe('with no Place', () => {
        it('saves, reads and lists a Pin with no Place id', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);
            const pin = unplacedPinOf(PIN_1);
            const expected = { ...pin, version: 1 };
            const day = toDay('1850-06-01');

            expect(pin).not.toHaveProperty('placeId');
            expect(await store.addPin({ ...a, pin })).toEqual({
              ok: true,
              value: expected,
            });

            const found = await store.findPin({ ...a, pinId: PIN_1 });

            expect(found).toEqual(expected);
            expect(found).not.toHaveProperty('placeId');
            expect(await store.listPins(a)).toHaveLength(1);
            expect(
              await store.listPersonPins({ ...a, personId: ID_1 })
            ).toHaveLength(1);
            expect(await store.listPinsOn({ ...a, day })).toHaveLength(1);
            expect(await store.addPin({ ...a, pin })).toEqual({
              ok: true,
              value: expected,
            });
          });
        });

        it('refuses a Pin with no Place for a Person of another Tree', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);

            expect(
              await store.addPin({
                ...a,
                pin: unplacedPinOf(PIN_1, { personId: ID_4 }),
              })
            ).toEqual(NOT_FOUND);
          });
        });

        it('removes the Place of a Pin and keeps the Place', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);
            const before = await store.findPlace({ ...a, placeId: PLACE_1 });

            await store.addPin({ ...a, pin: pinOf(PIN_1) });

            const next = unplacedPinOf(PIN_1, { address: 'Moved' });

            expect(
              await store.updatePin({ ...a, pin: next, version: 1 })
            ).toEqual({ ok: true, value: { ...next, version: 2 } });
            expect(
              await store.findPin({ ...a, pinId: PIN_1 })
            ).not.toHaveProperty('placeId');
            expect(before).toMatchObject({ id: PLACE_1 });
            expect(await store.findPlace({ ...a, placeId: PLACE_1 })).toEqual(
              before
            );
          });
        });

        it('gives a Place to a Pin with none', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);

            await store.addPin({ ...a, pin: unplacedPinOf(PIN_1) });

            const next = pinOf(PIN_1, { placeId: PLACE_2 });

            expect(
              await store.updatePin({ ...a, pin: next, version: 1 })
            ).toEqual({ ok: true, value: { ...next, version: 2 } });
          });
        });

        it('gives a new Place to a Pin with none', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);

            await store.addPin({ ...a, pin: unplacedPinOf(PIN_1) });

            const saved = await store.updatePinAt({
              ...a,
              pin: unplacedPinOf(PIN_1),
              place: placeOf(PLACE_3, {}),
              version: 1,
            });

            expect(saved.ok && saved.value.placeId).toBe(PLACE_3);
          });
        });

        it('ignores a name for a Pin with no Place', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);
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
          });
        });

        it('refuses an update of a Pin with no Place from another Tree', async () => {
          await withStore(async store => {
            const { a, b } = await withRows(store);

            await store.addPin({ ...a, pin: unplacedPinOf(PIN_1) });

            expect(
              await store.updatePin({
                ...b,
                pin: unplacedPinOf(PIN_1, { personId: ID_4 }),
                version: 1,
              })
            ).toEqual(NOT_FOUND);
          });
        });
      });

      // NFR-09
      it('refuses an update to a Person or Place of another Tree', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);

          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          for (const fields of [{ personId: ID_4 }, { placeId: PLACE_3 }]) {
            expect(
              await store.updatePin({
                ...a,
                pin: pinOf(PIN_1, fields),
                version: 1,
              })
            ).toEqual(NOT_FOUND);
          }

          expect(await store.findPin({ ...a, pinId: PIN_1 })).toEqual({
            ...pinOf(PIN_1),
            version: 1,
          });
        });
      });

      // NFR-03
      it('treats an id that is not a UUID as one that matches nothing', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
          const badTree = { accountId: a.accountId, treeId: MALFORMED_TREE };
          const badId = { ...pinOf(PIN_1), id: 'nope' } as PinInput;
          const badPerson = { ...pinOf(PIN_1), personId: 'nope' } as PinInput;
          const badPlace = { ...pinOf(PIN_1), placeId: 'nope' } as PinInput;

          expect(
            await store.findPin({ ...a, pinId: 'nope' as PinId })
          ).toBeUndefined();

          for (const pin of [badId, badPerson, badPlace]) {
            expect(await store.addPin({ ...a, pin })).toEqual(NOT_FOUND);
            expect(await store.updatePin({ ...a, pin, version: 1 })).toEqual(
              NOT_FOUND
            );
          }

          expect(await store.addPin({ ...badTree, pin: pinOf(PIN_1) })).toEqual(
            NOT_FOUND
          );
          expect(await store.findPin({ ...a, pinId: PIN_1 })).toBeUndefined();
        });
      });

      // PIN-02
      it('keeps one Pin for an id in either case', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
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
      });

      // PIN-02
      it('gives the Person and Place of a Pin in lower case', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
          // A cast skips the schema, which makes each id lower case first.
          const upper = {
            ...pinOf(PIN_1),
            personId: ID_2.toUpperCase(),
            placeId: PLACE_2.toUpperCase(),
          } as PinInput;
          const expected = pinOf(PIN_1, { personId: ID_2, placeId: PLACE_2 });

          expect(await store.addPin({ ...a, pin: upper })).toEqual({
            ok: true,
            value: { ...expected, version: 1 },
          });
          expect(
            await store.updatePin({ ...a, pin: upper, version: 1 })
          ).toEqual({ ok: true, value: { ...expected, version: 2 } });
        });
      });

      // NFR-09
      it.each([0, 1.5, Number.NaN, 2 ** 31, -1])(
        'gives conflict for the version %s',
        async version => {
          await withStore(async store => {
            const { a } = await withRows(store);

            await store.addPin({ ...a, pin: pinOf(PIN_1) });

            expect(
              await store.updatePin({ ...a, pin: pinOf(PIN_1), version })
            ).toEqual({ error: 'conflict', ok: false });
          });
        }
      );

      // NFR-09
      it('returns copies that a caller may change', async () => {
        await withStore(async store => {
          const { a } = await withRows(store);
          const input = pinOf(PIN_1);
          const added = await store.addPin({ ...a, pin: input });
          const found = await store.findPin({ ...a, pinId: PIN_1 });

          for (const copy of [added.ok && added.value, found, input]) {
            if (copy) {
              copy.date.date1 = '1900';
            }
          }

          expect(
            (await store.findPin({ ...a, pinId: PIN_1 }))?.date.date1
          ).toBe('1850');
        });
      });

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

        // PIN-04
        it('returns a Pin on the days of its date and no other', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);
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
          });
        });

        // PIN-04
        it('clips a Pin by the birth and death of its Person', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);

            await store.updatePerson({
              ...a,
              person: personOf(ID_2, { birth: '1830', death: '1860' }),
              version: 1,
            });
            await store.updatePerson({
              ...a,
              person: personOf(ID_3, { birth: '1900' }),
              version: 1,
            });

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
          });
        });

        // PIN-04
        it('uses a death that is added after the Pin is saved', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);
            const id = await pinned(store, a, 1, 'AFT 1850');

            expect(await idsOn(store, a, '1900-01-01')).toEqual([id]);

            await store.updatePerson({
              ...a,
              person: personOf(ID_1, { death: '1860' }),
              version: 1,
            });

            expect(await idsOn(store, a, '1900-01-01')).toEqual([]);
            expect(await idsOn(store, a, '1855-01-01')).toEqual([id]);
          });
        });

        // PIN-04
        it('returns three Pins at one Place, each with that Place', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);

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
          });
        });

        // PIN-06
        it('lists each Pin with its span', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);

            await store.updatePerson({
              ...a,
              person: personOf(ID_2, { death: '1860' }),
              version: 1,
            });

            const id = await pinned(store, a, 1, 'AFT 1850', ID_2);
            const listed = await store.listPins(a);

            expect(listed.map(pin => pin.id)).toEqual([id]);
            expect(listed[0]).toMatchObject({
              date: pinOf(id, { date: 'AFT 1850' }).date,
              version: 1,
            });
            expect(isCurrentOn(listed[0].span, toDay('1855-01-01'))).toBe(true);
            expect(isCurrentOn(listed[0].span, toDay('1865-01-01'))).toBe(
              false
            );
          });
        });

        // PIN-04, PIN-06
        it('holds a day in the list span if and only if the day query returns the Pin', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);

            await store.updatePerson({
              ...a,
              person: personOf(ID_2, { birth: '1830', death: '1860' }),
              version: 1,
            });
            await store.updatePerson({
              ...a,
              person: personOf(ID_3, { birth: '1900' }),
              version: 1,
            });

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
          });
        });

        // NFR-09
        it('returns no Pins for another Account’s Tree or an id that is not a UUID', async () => {
          await withStore(async store => {
            const { a, b } = await withRows(store);

            await pinned(store, a, 1, 'FROM 1840 TO 1855');

            const day = toDay('1850-01-01');
            const bad = { accountId: MALFORMED_ACCOUNT, treeId: a.treeId };
            const badTree = { accountId: a.accountId, treeId: MALFORMED_TREE };

            for (const scope of [
              { accountId: b.accountId, treeId: a.treeId },
              { accountId: MISSING_ACCOUNT, treeId: a.treeId },
              { accountId: a.accountId, treeId: MISSING_TREE },
              bad,
              badTree,
            ]) {
              expect(await store.listPins(scope)).toEqual([]);
              expect(await store.listPinsOn({ ...scope, day })).toEqual([]);
            }

            expect(await store.listPins(a)).toHaveLength(1);
            expect(await store.listPins(b)).toEqual([]);
          });
        });

        // EXP-05
        it('lists the Pins of one Person with their spans, ordered by id', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);

            await store.updatePerson({
              ...a,
              person: personOf(ID_2, { birth: '1830', death: '1860' }),
              version: 1,
            });

            const late = await pinned(store, a, 2, 'AFT 1850', ID_2);
            const early = await pinned(store, a, 1, 'BEF 1850', ID_2);

            await pinned(store, a, 3, '1850', ID_1);

            const listed = await store.listPersonPins({
              ...a,
              personId: ID_2,
            });

            expect(listed.map(pin => pin.id)).toEqual([early, late]);
            expect(listed.every(pin => pin.personId === ID_2)).toBe(true);
            expect(listed[0].span).toEqual({
              validFrom: toDay('1830-01-01'),
              validTo: toDay('1850-01-01'),
            });
            expect(
              await store.listPersonPins({ ...a, personId: ID_3 })
            ).toEqual([]);
          });
        });

        // NFR-09
        it('lists no Pins of a Person for another Account’s Tree or an id that is not a UUID', async () => {
          await withStore(async store => {
            const { a, b } = await withRows(store);

            await pinned(store, a, 1, '1850', ID_1);

            for (const scope of [
              { accountId: b.accountId, treeId: a.treeId },
              { accountId: MISSING_ACCOUNT, treeId: a.treeId },
              { accountId: a.accountId, treeId: MISSING_TREE },
              { accountId: MALFORMED_ACCOUNT, treeId: a.treeId },
              { accountId: a.accountId, treeId: MALFORMED_TREE },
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
          });
        });

        // NFR-09
        it('lists no more than the cap of one Person’s Pins, ordered by id', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);

            for (let n = MAX_PINS; n >= 0; n -= 1) {
              await store.addPin({
                ...a,
                pin: pinOf(pinIdOf(n), { date: '1850', personId: ID_1 }),
              });
            }

            const listed = await store.listPersonPins({
              ...a,
              personId: ID_1,
            });

            expect(listed).toHaveLength(MAX_PINS);
            expect(listed[0].id).toBe(pinIdOf(0));
            expect(listed[MAX_PINS - 1].id).toBe(pinIdOf(MAX_PINS - 1));
          });
        }, 300_000);

        // NFR-09
        it('lists no more than the cap, ordered by id', async () => {
          await withStore(async store => {
            const { a } = await withRows(store);

            for (let n = MAX_PINS; n >= 0; n -= 1) {
              await store.addPin({
                ...a,
                pin: pinOf(pinIdOf(n), { date: '1850' }),
              });
            }

            const listed = await store.listPins(a);
            const found = await store.listPinsOn({
              ...a,
              day: toDay('1850-06-01'),
            });

            // NFR-04: the pages have no total cap.
            expect(
              await readAll<PinId>(after => store.pagePins({ ...a, after }))
            ).toEqual(
              Array.from({ length: MAX_PINS + 1 }, (_, n) => pinIdOf(n))
            );

            for (const rows of [listed, found]) {
              expect(rows).toHaveLength(MAX_PINS);
              expect(rows[0].id).toBe(pinIdOf(0));
              expect(rows[MAX_PINS - 1].id).toBe(pinIdOf(MAX_PINS - 1));
            }
          });
        }, 300_000);
      });
    });

    describe('export pages', () => {
      const idOf = (n: number, group: string) =>
        `01900000-0000-7000-${group}-${String(n).padStart(12, '0')}`;

      // NFR-04
      it('pages 2,001 Persons, each once, with no total cap', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const ids = Array.from({ length: MAX_LISTED + 1 }, (_, n) =>
            idOf(n, '8000')
          );

          for (const id of ids) {
            await store.addPerson({ ...a, person: personOf(id, {}) });
          }

          const first = await store.pagePersons(a);

          expect(first).toHaveLength(PAGE_SIZE);
          expect(
            await readAll<PersonId>(after => store.pagePersons({ ...a, after }))
          ).toEqual(ids);
        });
      }, 60_000);

      // NFR-04
      it('pages more Relationships than one page holds, each once', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const ids = Array.from({ length: PAGE_SIZE + 1 }, (_, n) =>
            idOf(n, '9000')
          );

          await store.addPerson({ ...a, person: personOf(ID_1, {}) });
          await store.addPerson({ ...a, person: personOf(ID_2, {}) });

          for (const id of ids) {
            await store.addRelationship({
              ...a,
              relationship: parentOf(id, ID_1, ID_2),
            });
          }

          const first = await store.pageRelationships(a);

          expect(first).toHaveLength(PAGE_SIZE);
          expect(
            await readAll<RelationshipId>(after =>
              store.pageRelationships({ ...a, after })
            )
          ).toEqual(ids);
        });
      }, 60_000);

      // NFR-04
      it('gives an empty first page for a Tree with no rows', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          expect(await store.pagePersons(a)).toEqual([]);
          expect(await store.pageRelationships(a)).toEqual([]);
        });
      });

      // NFR-10
      it('gives an empty page to an Account that may not access the Tree', async () => {
        await withStore(async store => {
          const { a, b } = await twoTrees(store);

          await store.addPerson({ ...a, person: personOf(ID_1, {}) });
          await store.addPerson({ ...a, person: personOf(ID_2, {}) });
          await store.addRelationship({
            ...a,
            relationship: parentOf(REL_1, ID_1, ID_2),
          });

          for (const scope of [
            { accountId: b.accountId, treeId: a.treeId },
            { accountId: MISSING_ACCOUNT, treeId: a.treeId },
            { accountId: a.accountId, treeId: MISSING_TREE },
          ]) {
            expect(await store.pagePersons(scope)).toEqual([]);
            expect(await store.pageRelationships(scope)).toEqual([]);
          }
        });
      });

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

      /** The Place ids of each page of Place names, in order. */
      const pagedNames = async (store: TreeStore, scope: TreeScope) =>
        readAll<PlaceId>(async after =>
          (await store.pagePlaceNames({ ...scope, after })).map(row => ({
            id: row.placeId,
          }))
        );

      // NFR-04
      it('pages more named Places than one page holds, each once', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const ids = Array.from({ length: PAGE_SIZE + 1 }, (_, n) =>
            idOf(n, 'a100')
          );

          for (const id of ids) {
            await savePlaceNamed(store, a, id);
          }

          expect(await store.pagePlaceNames(a)).toHaveLength(PAGE_SIZE);
          expect(await pagedNames(store, a)).toEqual(ids);
        });
      }, 60_000);

      // D2
      it('counts only a Place with a name in a page of Place names', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          for (let n = 0; n <= PAGE_SIZE; n += 1) {
            await store.addPlace({ ...a, place: placeOf(idOf(n, 'a200'), {}) });
          }

          await savePlaceNamed(store, a, idOf(PAGE_SIZE + 1, 'a200'));

          expect(
            (await store.pagePlaceNames(a)).map(row => row.placeId)
          ).toEqual([idOf(PAGE_SIZE + 1, 'a200')]);
        });
      }, 60_000);

      it('keeps the names of one Place in one row, as listPlaceNames gives them', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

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
        });
      });

      it('pages Places in the order of their id, after an id', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          for (const id of [PLACE_2, PLACE_1, PLACE_3]) {
            await store.addPlace({ ...a, place: placeOf(id, {}) });
          }

          expect((await store.pagePlaces(a)).map(p => p.id)).toEqual([
            PLACE_1,
            PLACE_2,
            PLACE_3,
          ]);
          expect(
            (await store.pagePlaces({ ...a, after: PLACE_1 })).map(p => p.id)
          ).toEqual([PLACE_2, PLACE_3]);
        });
      });

      // PIN-04, PIN-10
      it('pages Pins with the span of listPins, and a Pin with no Place has no Place id', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          await store.addPerson({
            ...a,
            person: personOf(ID_1, { death: '1860' }),
          });
          await store.addPlace({ ...a, place: placeOf(PLACE_1, {}) });
          await store.addPin({ ...a, pin: pinOf(PIN_1, { date: '1900' }) });
          await store.addPin({ ...a, pin: unplacedPinOf(PIN_2) });

          const page = await store.pagePins(a);

          expect(page).toEqual(await store.listPins(a));
          expect(page.map(pin => pin.id)).toEqual([PIN_1, PIN_2]);
          expect('placeId' in page[1]).toBe(false);
          expect(
            (await store.pagePins({ ...a, after: PIN_1 })).map(pin => pin.id)
          ).toEqual([PIN_2]);
        });
      });

      // NFR-04
      it('gives an empty first page of Places, Place names and Pins for a Tree with none', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          expect(await store.pagePlaces(a)).toEqual([]);
          expect(await store.pagePlaceNames(a)).toEqual([]);
          expect(await store.pagePins(a)).toEqual([]);
        });
      });

      // NFR-10
      it('gives an empty page of Places, Place names and Pins to an Account that may not access the Tree', async () => {
        await withStore(async store => {
          const { a, b } = await twoTrees(store);

          await store.addPerson({ ...a, person: personOf(ID_1, {}) });
          await savePlaceNamed(store, a, PLACE_1);
          await store.addPin({ ...a, pin: pinOf(PIN_1) });

          for (const scope of [
            { accountId: b.accountId, treeId: a.treeId },
            { accountId: MISSING_ACCOUNT, treeId: a.treeId },
            { accountId: a.accountId, treeId: MISSING_TREE },
            { ...a, accountId: MALFORMED_ACCOUNT },
            { ...a, treeId: MALFORMED_TREE },
          ]) {
            expect(await store.pagePlaces(scope)).toEqual([]);
            expect(await store.pagePlaceNames(scope)).toEqual([]);
            expect(await store.pagePins(scope)).toEqual([]);
          }

          expect(
            await store.pagePlaces({ ...a, after: 'nope' as PlaceId })
          ).toEqual([]);
          expect(
            await store.pagePlaceNames({ ...a, after: 'nope' as PlaceId })
          ).toEqual([]);
          expect(
            await store.pagePins({ ...a, after: 'nope' as PinId })
          ).toEqual([]);
        });
      });

      // NFR-03
      it('gives an empty page for an id that is not a UUID', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          await store.addPerson({ ...a, person: personOf(ID_1, {}) });

          for (const scope of [
            { ...a, accountId: MALFORMED_ACCOUNT },
            { ...a, treeId: MALFORMED_TREE },
          ]) {
            expect(await store.pagePersons(scope)).toEqual([]);
            expect(await store.pageRelationships(scope)).toEqual([]);
          }

          expect(
            await store.pagePersons({ ...a, after: 'nope' as PersonId })
          ).toEqual([]);
          expect(
            await store.pageRelationships({
              ...a,
              after: 'nope' as RelationshipId,
            })
          ).toEqual([]);
        });
      });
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

      // NFR-09, NFR-10
      it('opens the signed-in Account’s own Tree for that Viewer', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          expect(await openAs(store, a.accountId, a.treeId)).toEqual({
            ok: true,
            value: expect.objectContaining({
              tree: { id: a.treeId, name: 'Tree A' },
              viewer: { accountId: a.accountId },
            }),
          });
        });
      });

      // NFR-10
      it('opens the Account’s Tree when no id is given', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);

          expect(await openAs(store, a.accountId)).toEqual({
            ok: true,
            value: expect.objectContaining({
              tree: { id: a.treeId, name: 'Tree A' },
              viewer: { accountId: a.accountId },
            }),
          });
        });
      });

      // PPL-01, NFR-10
      it('gives each Person a living status from the death date and the deceased mark', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const opened = await openAs(store, a.accountId, a.treeId);

          if (!opened.ok) {
            throw new Error('setup failed');
          }

          const { persons } = opened.value;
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
        });
      });

      // PPL-01, NFR-10
      it('counts a Person born more than 110 years before today as not living', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const opened = await openAs(
            store,
            a.accountId,
            a.treeId,
            new Date('2026-12-05T00:00:00Z')
          );

          if (!opened.ok) {
            throw new Error('setup failed');
          }

          const { persons } = opened.value;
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
      it('updates through the group, and refuses a stale version', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const opened = await openAs(store, a.accountId, a.treeId);

          if (!opened.ok) {
            throw new Error('setup failed');
          }

          const { persons } = opened.value;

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
          ).toEqual({ error: 'conflict', ok: false });
        });
      });

      // NFR-04, NFR-10
      it('pages Persons with their living status, and Relationships', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const opened = await openAs(store, a.accountId, a.treeId);

          if (!opened.ok) {
            throw new Error('setup failed');
          }

          const { persons, relationships } = opened.value;

          await persons.create(personOf(ID_1, {}));
          await persons.create(personOf(ID_2, { deceased: true }));
          await relationships.create(parentOf(REL_1, ID_1, ID_2));

          expect((await persons.page()).map(p => [p.id, p.living])).toEqual([
            [ID_1, true],
            [ID_2, false],
          ]);
          expect((await persons.page(ID_1)).map(p => p.id)).toEqual([ID_2]);
          expect((await relationships.page()).map(r => r.id)).toEqual([REL_1]);
          expect(await relationships.page(REL_1 as RelationshipId)).toEqual([]);
        });
      });

      // NFR-04, NFR-10
      it('pages Places, Place names and Pins through the groups', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const opened = await openAs(store, a.accountId, a.treeId);

          if (!opened.ok) {
            throw new Error('setup failed');
          }

          const { persons, pins, places } = opened.value;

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

          expect((await places.page()).map(p => p.id)).toEqual([
            PLACE_1,
            PLACE_2,
          ]);
          expect((await places.page(PLACE_1)).map(p => p.id)).toEqual([
            PLACE_2,
          ]);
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
        });
      });

      describe('relationships', () => {
        /** Opens Tree A with Persons 1 to 5. */
        const openWithPersons = async (store: TreeStore) => {
          const { a } = await twoTrees(store);
          const opened = await openAs(store, a.accountId, a.treeId);

          if (!opened.ok) {
            throw new Error('setup failed');
          }

          for (const id of [ID_1, ID_2, ID_3, ID_4, ID_5]) {
            await opened.value.persons.create(personOf(id, {}));
          }

          return opened.value;
        };

        // PPL-02
        it('lists, gets, and saves a Relationship', async () => {
          await withStore(async store => {
            const { relationships } = await openWithPersons(store);
            const input = parentOf(REL_1, ID_1, ID_2);
            const created = await relationships.create(input);
            const expected = { ...input, version: 1 };

            expect(created).toEqual({ ok: true, value: expected });
            expect(await relationships.get(input.id)).toEqual(expected);
            expect(await relationships.list()).toEqual([expected]);
            expect(
              await relationships.get(REL_2 as RelationshipId)
            ).toBeUndefined();
          });
        });

        // PPL-02
        it('refuses a cycle and saves nothing', async () => {
          await withStore(async store => {
            const { relationships } = await openWithPersons(store);

            await relationships.create(parentOf(REL_1, ID_1, ID_2));

            const before = await relationships.list();

            expect(
              await relationships.create(parentOf(REL_2, ID_2, ID_1))
            ).toEqual({ error: 'cycle', ok: false });
            expect(await relationships.list()).toEqual(before);
          });
        });

        // PPL-02
        it('refuses a third biological parent, and saves an adoptive one', async () => {
          await withStore(async store => {
            const { relationships } = await openWithPersons(store);

            await relationships.create(parentOf(REL_1, ID_1, ID_4));
            await relationships.create(parentOf(REL_2, ID_2, ID_4));

            const before = await relationships.list();

            expect(
              await relationships.create(parentOf(REL_3, ID_3, ID_4))
            ).toEqual({ error: 'third-biological-parent', ok: false });
            expect(await relationships.list()).toEqual(before);

            const adoptive = await relationships.create(
              parentOf(REL_3, ID_3, ID_4, 'adoptive')
            );

            expect(adoptive.ok).toBe(true);
            expect(await relationships.list()).toHaveLength(3);
          });
        });

        // PPL-02
        it('refuses an update to a third biological parent', async () => {
          await withStore(async store => {
            const { relationships } = await openWithPersons(store);

            await relationships.create(parentOf(REL_1, ID_1, ID_4));
            await relationships.create(parentOf(REL_2, ID_2, ID_4));
            await relationships.create(parentOf(REL_3, ID_3, ID_4, 'adoptive'));

            const before = await relationships.list();

            expect(
              await relationships.update(parentOf(REL_3, ID_3, ID_4), 1)
            ).toEqual({ error: 'third-biological-parent', ok: false });
            expect(await relationships.list()).toEqual(before);
          });
        });

        // PPL-02
        it('refuses a Person as their own spouse', async () => {
          await withStore(async store => {
            const { relationships } = await openWithPersons(store);

            expect(
              await relationships.create(spouseOf(REL_1, ID_1, ID_1))
            ).toEqual({ error: 'self', ok: false });
            expect(await relationships.list()).toEqual([]);
          });
        });

        // PPL-02
        it('refuses spouses added again in the other order', async () => {
          await withStore(async store => {
            const { relationships } = await openWithPersons(store);

            await relationships.create(spouseOf(REL_1, ID_1, ID_2));

            const before = await relationships.list();

            expect(
              await relationships.create(spouseOf(REL_2, ID_2, ID_1))
            ).toEqual({ error: 'duplicate', ok: false });
            expect(await relationships.list()).toEqual(before);
          });
        });

        // PPL-02
        it('updates a Relationship with the version read, and refuses a stale one', async () => {
          await withStore(async store => {
            const { relationships } = await openWithPersons(store);

            await relationships.create(parentOf(REL_1, ID_1, ID_2));

            const step = parentOf(REL_1, ID_1, ID_2, 'step');
            const updated = await relationships.update(step, 1);

            expect(updated).toEqual({
              ok: true,
              value: { ...step, version: 2 },
            });
            expect(await relationships.update(step, 1)).toEqual({
              error: 'conflict',
              ok: false,
            });
            expect(
              await relationships.update(parentOf(REL_4, ID_1, ID_3), 1)
            ).toEqual(NOT_FOUND);
          });
        });

        // PPL-02
        it('lists no more than the cap, and refuses a write when the list is full', async () => {
          await withStore(async store => {
            const { a } = await twoTrees(store);
            const opened = await openAs(store, a.accountId, a.treeId);

            if (!opened.ok) {
              throw new Error('setup failed');
            }

            const { persons, relationships } = opened.value;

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
          });
        }, 120_000);

        // NFR-09
        it('gives not-found for a Person outside the Tree', async () => {
          await withStore(async store => {
            const { relationships } = await openWithPersons(store);
            const outside = '01900000-0000-7000-8000-0000000000ff';

            expect(
              await relationships.create(parentOf(REL_1, ID_1, outside))
            ).toEqual(NOT_FOUND);
            expect(await relationships.list()).toEqual([]);
          });
        });

        // NFR-09
        it('keeps a Relationship of Tree A out of Account B’s Tree', async () => {
          await withStore(async store => {
            const { a, b } = await twoTrees(store);
            const asA = await openAs(store, a.accountId, a.treeId);
            const asB = await openAs(store, b.accountId, b.treeId);

            if (!asA.ok || !asB.ok) {
              throw new Error('setup failed');
            }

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
          });
        });
      });

      describe('places and pins', () => {
        /** Opens Tree A with Persons 1 and 2, and Tree B with Person 4 and Place 3. */
        const openBoth = async (store: TreeStore) => {
          const { a, b } = await twoTrees(store);
          const asA = await openAs(store, a.accountId, a.treeId);
          const asB = await openAs(store, b.accountId, b.treeId);

          if (!asA.ok || !asB.ok) {
            throw new Error('setup failed');
          }

          for (const id of [ID_1, ID_2]) {
            await asA.value.persons.create(personOf(id, {}));
          }

          await asB.value.persons.create(personOf(ID_4, {}));
          await asB.value.places.create(placeOf(PLACE_3, {}));

          return { a, a2: asA.value, b2: asB.value };
        };

        // PIN-06
        it('saves a Place, then a Pin that joins a Person and that Place', async () => {
          await withStore(async store => {
            const { a2 } = await openBoth(store);
            const place = placeOf(PLACE_1, {});
            const pin = pinOf(PIN_1);

            expect(await a2.places.create(place)).toEqual({
              ok: true,
              value: { ...place, version: 1 },
            });
            expect(await a2.pins.create(pin)).toEqual({
              ok: true,
              value: { ...pin, version: 1 },
            });
            expect(await a2.places.get(PLACE_1)).toEqual({
              ...place,
              version: 1,
            });
            expect(await a2.pins.get(PIN_1)).toEqual({ ...pin, version: 1 });
            expect(await a2.places.list()).toEqual([{ ...place, version: 1 }]);
            expect(await a2.places.get(PLACE_2)).toBeUndefined();
            expect(await a2.pins.get(PIN_2)).toBeUndefined();
          });
        });

        // PIN-01, PIN-04
        it('creates a Pin at a new Place through the group', async () => {
          await withStore(async store => {
            const { a2 } = await openBoth(store);
            const place = placeOf(PLACE_1, {});
            const pin = pinOf(PIN_1, { date: 'ABT 1850' });
            const saved = await a2.pins.createAt(pin, place);

            expect(saved).toEqual({ ok: true, value: { ...pin, version: 1 } });
            expect(await a2.places.get(PLACE_1)).toEqual({
              ...place,
              version: 1,
            });
            expect(await a2.pins.listOn(toDay('1850-06-01'))).toHaveLength(1);
          });
        });

        // NFR-09
        it('gives not-found and saves no Place for a Person of another Tree', async () => {
          await withStore(async store => {
            const { a2 } = await openBoth(store);

            expect(
              await a2.pins.createAt(
                pinOf(PIN_1, { personId: ID_4 }),
                placeOf(PLACE_1, {})
              )
            ).toEqual(NOT_FOUND);
            expect(await a2.places.list()).toEqual([]);
          });
        });

        // PIN-02, PIN-04
        it('updates a Pin at a new Place through the group', async () => {
          await withStore(async store => {
            const { a2 } = await openBoth(store);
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
            expect(await a2.places.get(PLACE_2)).toEqual({
              ...place,
              version: 1,
            });
            expect(await a2.pins.listOn(toDay('1842-06-01'))).toHaveLength(1);
            expect(await a2.pins.listOn(toDay('1850-06-01'))).toHaveLength(0);
          });
        });

        // NFR-09
        it('gives not-found and saves no Place for a Pin that is missing', async () => {
          await withStore(async store => {
            const { a2 } = await openBoth(store);

            expect(
              await a2.pins.updateAt(pinOf(PIN_1), placeOf(PLACE_2, {}), 1)
            ).toEqual(NOT_FOUND);
            expect(await a2.places.list()).toEqual([]);
          });
        });

        // PIN-02
        it('adds a Pin to an existing Place and adds no Place', async () => {
          await withStore(async store => {
            const { a2 } = await openBoth(store);

            await a2.places.create(placeOf(PLACE_1, {}));
            await a2.pins.create(pinOf(PIN_1));

            const second = await a2.pins.create(
              pinOf(PIN_2, { personId: ID_2 })
            );

            expect(second.ok && second.value.placeId).toBe(PLACE_1);
            expect(await a2.places.list()).toHaveLength(1);
            expect((await a2.pins.list()).map(pin => pin.placeId)).toEqual([
              PLACE_1,
              PLACE_1,
            ]);
          });
        });

        // PIN-06
        it('updates a Place and a Pin, and refuses a stale version', async () => {
          await withStore(async store => {
            const { a2 } = await openBoth(store);

            await a2.places.create(placeOf(PLACE_1, {}));
            await a2.pins.create(pinOf(PIN_1));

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
            expect(await a2.places.update(placeOf(PLACE_1, {}), 1)).toEqual({
              error: 'conflict',
              ok: false,
            });
            expect(await a2.pins.update(pinOf(PIN_1), 1)).toEqual({
              error: 'conflict',
              ok: false,
            });
          });
        });

        // EXP-04, NFR-10
        it('saves and lists the names of a Place, and refuses a stale version', async () => {
          await withStore(async store => {
            const { a2 } = await openBoth(store);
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
            expect(await a2.places.saveNames(input, 1)).toEqual({
              error: 'conflict',
              ok: false,
            });
          });
        });

        // NFR-09
        it('gives not-found for a Pin whose Person or Place is in another Tree', async () => {
          await withStore(async store => {
            const { a2 } = await openBoth(store);

            await a2.places.create(placeOf(PLACE_1, {}));

            expect(
              await a2.pins.create(pinOf(PIN_1, { personId: ID_4 }))
            ).toEqual(NOT_FOUND);
            expect(
              await a2.pins.create(pinOf(PIN_1, { placeId: PLACE_3 }))
            ).toEqual(NOT_FOUND);
            expect(await a2.pins.list()).toEqual([]);
          });
        });

        // NFR-09
        it('gives not-found when the store refuses a create', async () => {
          await withStore(async store => {
            const { a2 } = await openBoth(store);

            vi.spyOn(store, 'addPlace').mockResolvedValue({
              error: 'not-found',
              ok: false,
            });

            expect(await a2.places.create(placeOf(PLACE_1, {}))).toEqual(
              NOT_FOUND
            );
          });
        });

        // PIN-04
        it('queries the Pins of a day as the store does', async () => {
          await withStore(async store => {
            const { a, a2 } = await openBoth(store);

            await a2.places.create(placeOf(PLACE_1, {}));
            await a2.pins.create(pinOf(PIN_1, { date: 'FROM 1840 TO 1855' }));
            await a2.pins.create(pinOf(PIN_2, { date: '1900' }));

            const day = toDay('1850-06-01');
            const viaGroup = await a2.pins.listOn(day);

            expect(viaGroup.map(pin => pin.id)).toEqual([PIN_1]);
            expect(viaGroup).toEqual(await store.listPinsOn({ ...a, day }));
          });
        });

        // PIN-04
        it('lists each Pin with its span', async () => {
          await withStore(async store => {
            const { a, a2 } = await openBoth(store);

            await a2.places.create(placeOf(PLACE_1, {}));
            await a2.pins.create(pinOf(PIN_1));
            await a2.pins.create(pinOf(PIN_2, { date: '1900' }));

            const listed = await a2.pins.list();

            expect(listed).toHaveLength(2);
            expect(listed.every(pin => pin.span !== undefined)).toBe(true);
            expect(listed).toEqual(await store.listPins(a));
          });
        });

        // EXP-05
        it('lists the Pins of one Person as the store does', async () => {
          await withStore(async store => {
            const { a, a2 } = await openBoth(store);

            await a2.places.create(placeOf(PLACE_1, {}));
            await a2.pins.create(pinOf(PIN_1));
            await a2.pins.create(pinOf(PIN_2, { date: '1900' }));

            const personId = pinOf(PIN_1).personId;
            const viaGroup = await a2.pins.listOf(personId);

            expect(viaGroup.map(pin => pin.id)).toEqual([PIN_1, PIN_2]);
            expect(viaGroup.every(pin => pin.span !== undefined)).toBe(true);
            expect(viaGroup).toEqual(
              await store.listPersonPins({ ...a, personId })
            );
          });
        });

        // NFR-09
        it('keeps a Place and a Pin of Tree A out of Account B’s Tree', async () => {
          await withStore(async store => {
            const { a2, b2 } = await openBoth(store);

            await a2.places.create(placeOf(PLACE_1, {}));
            await a2.pins.create(pinOf(PIN_1));

            expect(await b2.places.get(PLACE_1)).toEqual(
              await b2.places.get(PLACE_2)
            );
            expect(await b2.pins.get(PIN_1)).toEqual(await b2.pins.get(PIN_2));
            expect(await b2.places.list()).toEqual([
              { ...placeOf(PLACE_3, {}), version: 1 },
            ]);
            expect(await b2.pins.list()).toEqual([]);
            expect(await b2.pins.listOn(toDay('1850-06-01'))).toEqual([]);
          });
        });
      });

      // NFR-09
      it('gives not-found when the store refuses a create', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const opened = await openAs(store, a.accountId, a.treeId);

          if (!opened.ok) {
            throw new Error('setup failed');
          }

          vi.spyOn(store, 'addPerson').mockResolvedValue(undefined);

          expect(await opened.value.persons.create(personOf(ID_1, {}))).toEqual(
            { error: 'not-found', ok: false }
          );
        });
      });

      // NFR-09
      it('keeps a Person of Tree A out of Account B’s Tree', async () => {
        await withStore(async store => {
          const { a, b } = await twoTrees(store);
          const asA = await openAs(store, a.accountId, a.treeId);
          const asB = await openAs(store, b.accountId, b.treeId);

          if (!asA.ok || !asB.ok) {
            throw new Error('setup failed');
          }

          await asA.value.persons.create(personOf(ID_1, {}));

          expect(await asB.value.persons.get(ID_1)).toEqual(
            await asB.value.persons.get(ID_2)
          );
          expect(await asB.value.persons.list()).toEqual([]);
        });
      });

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

            expect((await opened.value.persons.list()).map(p => p.id)).toEqual([
              ID_1,
              ID_2,
            ]);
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
      it('gives Account B the result of a Tree that does not exist', async () => {
        await withStore(async store => {
          const { a, b } = await twoTrees(store);
          const cross = await openAs(store, b.accountId, a.treeId);

          expect(cross).toEqual(NOT_FOUND);
          expect(cross).toEqual(await openAs(store, b.accountId, MISSING_TREE));
        });
      });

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
      it('returns nothing for an expired token, without asking the store', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const findTree = vi.spyOn(store, 'findTree');
          const later = new Date(NOW.getTime() + 31 * 86_400_000);

          expect(await openAs(store, a.accountId, a.treeId, later)).toEqual(
            NOT_FOUND
          );
          expect(findTree).not.toHaveBeenCalled();
        });
      });

      // NFR-03
      it('returns nothing when the session store is down', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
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
        });
      });

      // NFR-03
      it('treats a malformed id as not found, without asking the store', async () => {
        await withStore(async store => {
          const { a } = await twoTrees(store);
          const findTree = vi.spyOn(store, 'findTree');

          expect(await openAs(store, a.accountId, 'not-a-uuid')).toEqual(
            NOT_FOUND
          );
          expect(findTree).not.toHaveBeenCalled();
        });
      });
    });
  });
};
