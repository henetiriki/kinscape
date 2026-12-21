import { describe, expect, it } from 'vitest';

import type { TreeId } from '@ks/lib/domain/ids/types.ts';
import type { TreeScope, TreeStore } from '@ks/lib/domain/trees/types.ts';

import { asDay } from '@ks/lib/domain/boundaries/model.mts';
import { parseAccountId, parseTreeId } from '@ks/lib/domain/ids/ids.mts';
import { personInputSchema } from '@ks/lib/domain/persons/schemas.mts';
import { pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';
import {
  placeInputSchema,
  placeNamesInputSchema,
} from '@ks/lib/domain/places/schemas.mts';
import { relationshipInputSchema } from '@ks/lib/domain/relationships/schemas.mts';
import {
  NOT_FOUND,
  runTreeStoreContract,
} from '@ks/server/trees/__tests__/contract.ts';
import { memoryStore } from '@ks/server/trees/memory-store.mts';

const ACCOUNT = parseAccountId('00000000-0000-4000-8000-0000000000a1')!;
const TREE_A = parseTreeId('00000000-0000-4000-8000-0000000000b1')!;
const TREE_B = parseTreeId('00000000-0000-4000-8000-0000000000b2')!;

const personIds = async (store: TreeStore, scope: TreeScope) =>
  (await store.listPersons(scope)).map(person => person.id);

runTreeStoreContract('memory', async seed => ({
  close: async () => {},
  store: memoryStore(seed),
}));

// NFR-03
describe('memoryStore seed', () => {
  it('lists a seeded Account’s Trees ordered by id', async () => {
    const store = memoryStore([
      {
        id: ACCOUNT,
        issuer: 'test',
        subject: 's',
        trees: [
          { id: TREE_B, name: 'B' },
          { id: TREE_A, name: 'A' },
        ],
      },
    ]);

    expect(await store.findTrees(ACCOUNT)).toEqual([
      { id: TREE_A, name: 'A' },
      { id: TREE_B, name: 'B' },
    ]);
    expect(
      await store.findTree({ accountId: ACCOUNT, treeId: TREE_A })
    ).toEqual({ id: TREE_A, name: 'A' });
  });

  // NFR-09
  describe('a read-only Tree', () => {
    const OTHER = parseAccountId('00000000-0000-4000-8000-0000000000a2')!;
    const PERSON = personInputSchema.parse({
      id: '01900000-0000-7000-8000-0000000000a1',
      surname: 'Seed',
    });
    const NEW_PERSON = personInputSchema.parse({
      id: '01900000-0000-7000-8000-0000000000a2',
    });
    const SECOND = personInputSchema.parse({
      id: '01900000-0000-7000-8000-0000000000a4',
    });
    const REL = relationshipInputSchema.parse({
      childId: SECOND.id,
      id: '01900000-0000-7000-9000-0000000000b1',
      parentId: PERSON.id,
      subtype: 'biological',
      type: 'parent',
    });
    const NEW_REL = relationshipInputSchema.parse({
      ...REL,
      id: '01900000-0000-7000-9000-0000000000b2',
    });
    const PLACE = placeInputSchema.parse({
      id: '01900000-0000-7000-a000-0000000000c1',
      latitude: -33.9,
      longitude: 18.4,
    });
    const PIN = pinInputSchema.parse({
      date: '1850',
      eventType: 'residence',
      id: '01900000-0000-7000-b000-0000000000d1',
      personId: PERSON.id,
      placeId: PLACE.id,
    });
    const scope = { accountId: ACCOUNT, treeId: TREE_A };
    const build = (readOnly: TreeId[] = [TREE_A]) =>
      memoryStore(
        [
          {
            id: ACCOUNT,
            issuer: 'test',
            subject: 's',
            trees: [
              {
                id: TREE_A,
                name: 'A',
                persons: [PERSON, SECOND],
                relationships: [REL],
              },
            ],
          },
          {
            id: OTHER,
            issuer: 'test',
            subject: 'o',
            trees: [{ id: TREE_B, name: 'B', persons: [NEW_PERSON] }],
          },
        ],
        readOnly
      );

    it('refuses each write and does not change', async () => {
      // `frozen` reads `readOnly` at call time. A seed Tree holds no Place, so the Place and the Pin
      // are saved before the Tree is frozen: the Pin writes then fail only because of the freeze.
      const readOnly: TreeId[] = [];
      const store = build(readOnly);

      await store.addPlace({ ...scope, place: PLACE });
      await store.addPin({ ...scope, pin: PIN });
      readOnly.push(TREE_A);

      const before = await store.listPersons(scope);

      const relsBefore = await store.listRelationships(scope);

      expect(before).toEqual([
        { ...SECOND, version: 1 },
        { ...PERSON, version: 1 },
      ]);
      expect(relsBefore).toEqual([{ ...REL, version: 1 }]);
      expect(
        await store.addPerson({ ...scope, person: NEW_PERSON })
      ).toBeUndefined();
      expect(
        await store.updatePerson({
          ...scope,
          person: { ...PERSON, surname: 'Changed' },
          version: 1,
        })
      ).toEqual({ error: 'not-found', ok: false });
      expect(
        await store.addRelationship({ ...scope, relationship: NEW_REL })
      ).toEqual({ error: 'not-found', ok: false });
      expect(
        await store.updateRelationship({
          ...scope,
          relationship: REL,
          version: 1,
        })
      ).toEqual({ error: 'not-found', ok: false });
      expect(await store.addPlace({ ...scope, place: PLACE })).toEqual({
        error: 'not-found',
        ok: false,
      });
      expect(
        await store.updatePlace({ ...scope, place: PLACE, version: 1 })
      ).toEqual({ error: 'not-found', ok: false });
      expect(
        await store.replacePlaceNames({
          ...scope,
          ...placeNamesInputSchema.parse({
            names: [{ name: 'Gqeberha' }],
            placeId: PLACE.id,
          }),
          version: 1,
        })
      ).toEqual(NOT_FOUND);
      expect(await store.listPlaceNames(scope)).toEqual([]);
      expect(await store.addPin({ ...scope, pin: PIN })).toEqual(NOT_FOUND);
      expect(
        await store.addPin({ ...scope, name: 'Gqeberha', pin: PIN })
      ).toEqual(NOT_FOUND);
      expect(await store.updatePin({ ...scope, pin: PIN, version: 1 })).toEqual(
        NOT_FOUND
      );
      expect(
        await store.addPinAt({ ...scope, pin: PIN, place: PLACE })
      ).toEqual(NOT_FOUND);
      expect(
        await store.updatePinAt({
          ...scope,
          pin: PIN,
          place: PLACE,
          version: 1,
        })
      ).toEqual(NOT_FOUND);
      expect(await store.findPin({ ...scope, pinId: PIN.id })).toEqual({
        ...PIN,
        version: 1,
      });
      expect(await store.listPersons(scope)).toEqual(before);
      expect(await store.listRelationships(scope)).toEqual(relsBefore);
      expect(await store.listPlaces(scope)).toEqual([{ ...PLACE, version: 1 }]);
    });

    it('still writes to a Tree not on the list', async () => {
      const store = build();
      const own = { accountId: OTHER, treeId: TREE_B };

      const added = await store.addPerson({
        ...own,
        person: personInputSchema.parse({
          id: '01900000-0000-7000-8000-0000000000a3',
        }),
      });

      expect(added?.version).toBe(1);
    });

    it('shows neither Account a row of the other', async () => {
      const store = build();
      const own = { accountId: OTHER, treeId: TREE_B };

      expect(await personIds(store, own)).toEqual([NEW_PERSON.id]);
      expect(await personIds(store, scope)).toEqual([SECOND.id, PERSON.id]);
      expect(
        await store.listPersons({ accountId: OTHER, treeId: TREE_A })
      ).toEqual([]);
      expect(
        await store.listPersons({ accountId: ACCOUNT, treeId: TREE_B })
      ).toEqual([]);
    });
  });

  // PPL-01, PPL-02
  describe('a failing Tree', () => {
    const OTHER = parseAccountId('00000000-0000-4000-8000-0000000000a2')!;
    const PERSON = personInputSchema.parse({
      id: '01900000-0000-7000-8000-0000000000a1',
      surname: 'Seed',
    });
    const scope = { accountId: ACCOUNT, treeId: TREE_A };
    const build = () =>
      memoryStore(
        [
          {
            id: ACCOUNT,
            issuer: 'test',
            subject: 's',
            trees: [{ id: TREE_A, name: 'A', persons: [PERSON] }],
          },
          {
            id: OTHER,
            issuer: 'test',
            subject: 'o',
            trees: [{ id: TREE_B, name: 'B', persons: [PERSON] }],
          },
        ],
        [],
        [TREE_A]
      );

    it('throws a fixed message on both lists', async () => {
      const store = build();

      await expect(store.listPersons(scope)).rejects.toThrow(
        'The fixture Tree failed to load.'
      );
      await expect(store.listRelationships(scope)).rejects.toThrow(
        'The fixture Tree failed to load.'
      );
      await expect(store.pagePersons(scope)).rejects.toThrow(
        'The fixture Tree failed to load.'
      );
      await expect(store.pageRelationships(scope)).rejects.toThrow(
        'The fixture Tree failed to load.'
      );
      await expect(store.pagePlaces(scope)).rejects.toThrow(
        'The fixture Tree failed to load.'
      );
      await expect(store.pagePlaceNames(scope)).rejects.toThrow(
        'The fixture Tree failed to load.'
      );
      await expect(store.pagePins(scope)).rejects.toThrow(
        'The fixture Tree failed to load.'
      );
      await expect(store.listPlaces(scope)).rejects.toThrow(
        'The fixture Tree failed to load.'
      );
      await expect(store.listPlaceNames(scope)).rejects.toThrow(
        'The fixture Tree failed to load.'
      );
      await expect(store.listPins(scope)).rejects.toThrow(
        'The fixture Tree failed to load.'
      );
      await expect(
        store.listPinsOn({ ...scope, day: asDay(0) })
      ).rejects.toThrow('The fixture Tree failed to load.');
    });

    it('answers its other reads as before', async () => {
      const store = build();

      expect(await store.findPerson({ ...scope, personId: PERSON.id })).toEqual(
        { ...PERSON, version: 1 }
      );
      expect(await store.findTree(scope)).toEqual({ id: TREE_A, name: 'A' });
    });

    it('returns an empty list to an Account that may not access it', async () => {
      const store = build();
      const other = { accountId: OTHER, treeId: TREE_A };

      expect(await store.listPersons(other)).toEqual([]);
      expect(await store.listRelationships(other)).toEqual([]);
      expect(await store.listPlaces(other)).toEqual([]);
    });

    it('lists another Tree as before', async () => {
      const store = build();
      const own = { accountId: OTHER, treeId: TREE_B };

      expect(await personIds(store, own)).toEqual([PERSON.id]);
      expect(await store.listRelationships(own)).toEqual([]);
    });
  });

  it('refuses to add an Account over a seeded identity', async () => {
    const store = memoryStore([
      { id: ACCOUNT, issuer: 'test', subject: 's', trees: [] },
    ]);

    expect(
      await store.addAccount({ issuer: 'test', subject: 's', treeName: 'T' })
    ).toEqual({ error: 'exists', ok: false });
  });
});
