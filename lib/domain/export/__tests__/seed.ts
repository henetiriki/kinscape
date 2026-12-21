import type { ExportReads } from '@ks/lib/domain/export/types.ts';

import { parseRelationshipId } from '@ks/lib/domain/ids/ids.mts';
import { personInputSchema } from '@ks/lib/domain/persons/schemas.mts';
import {
  personIdOf,
  pinIdOf,
  placeIdOf,
} from '@ks/lib/domain/pins/__tests__/map-pin.ts';
import { pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';
import {
  placeInputSchema,
  placeNamesInputSchema,
} from '@ks/lib/domain/places/schemas.mts';
import { relationshipInputSchema } from '@ks/lib/domain/relationships/schemas.mts';
import { memorySessions } from '@ks/server/auth/memory-sessions.mts';
import { startSession } from '@ks/server/auth/sessions.mts';
import { memoryStore } from '@ks/server/trees/memory-store.mts';
import { openTree } from '@ks/server/trees/repository.mts';

export const ANA = personIdOf('a1');
export const BEN = personIdOf('a2');
export const PLACE = placeIdOf('c1');
export const PLACED_PIN = pinIdOf('d1');
export const UNPLACED_PIN = pinIdOf('d2');
export const SPOUSES = parseRelationshipId(
  '01900000-0000-7000-9000-0000000000e1'
)!;

/**
 * A synthetic Tree: two Persons, one Relationship, one Place with one name, a Pin at the Place and a Pin with
 * no Place. The reads are the page reads of the opened Tree.
 */
export const seedExport = async (): Promise<ExportReads> => {
  const store = memoryStore();
  const sessions = memorySessions();
  const added = await store.addAccount({
    issuer: 'test',
    subject: 'a',
    treeName: 'Tree a',
  });

  if (!added.ok) {
    throw new Error('setup failed');
  }

  const token = await startSession(sessions, () => new Date(), {
    accountId: added.value.accountId,
    email: 'a@example.test',
  });
  const opened = await openTree({ sessions, store }, token);

  if (!opened.ok) {
    throw new Error('open failed');
  }

  const tree = opened.value;

  await tree.persons.create(
    personInputSchema.parse({
      birth: '1850',
      givenNames: 'Ana',
      id: ANA,
      surname: 'Smit',
    })
  );
  await tree.persons.create(
    personInputSchema.parse({
      givenNames: 'Ben',
      id: BEN,
      surname: 'Smit',
    })
  );
  await tree.relationships.create(
    relationshipInputSchema.parse({
      id: SPOUSES,
      marriage: '12 MAR 1870',
      personAId: ANA,
      personBId: BEN,
      type: 'spouse',
    })
  );
  const place = await tree.places.create(
    placeInputSchema.parse({
      id: PLACE,
      latitude: -33.9,
      longitude: 18.4,
      precision: 'town',
    })
  );

  if (!place.ok) {
    throw new Error('place failed');
  }

  await tree.places.saveNames(
    placeNamesInputSchema.parse({
      names: [{ from: '1652', name: 'Kaapstad' }],
      placeId: PLACE,
    }),
    place.value.version
  );
  await tree.pins.create(
    pinInputSchema.parse({
      date: '1850',
      eventType: 'birth',
      id: PLACED_PIN,
      personId: ANA,
      placeId: PLACE,
    })
  );
  await tree.pins.create(
    pinInputSchema.parse({
      date: 'ABT 1860',
      eventType: 'residence',
      id: UNPLACED_PIN,
      personId: BEN,
    })
  );

  return {
    persons: tree.persons.page,
    pins: tree.pins.page,
    placeNames: tree.places.pageNames,
    places: tree.places.page,
    relationships: tree.relationships.page,
  };
};
