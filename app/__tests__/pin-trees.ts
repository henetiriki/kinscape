import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type { TreeRepository } from '@ks/server/trees/types.ts';

import { adapters, jar } from '@ks/__tests__/cookie-mocks';
import { addTreeAccounts } from '@ks/__tests__/tree-accounts';
import { pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

export const PERSON = '01900000-0000-7000-8000-0000000000a1';
export const PLACE = '01900000-0000-7000-a000-0000000000c1';
export const PIN = '01900000-0000-7000-b000-0000000000d1';
export const OTHER_PIN = '01900000-0000-7000-b000-0000000000d2';

/** Adds a Person to a Tree. */
export const addPerson = (
  tree: TreeRepository,
  id: string,
  givenNames: string,
  surname = 'Smit a'
) => tree.persons.create({ givenNames, id, surname } as never);

/** The input of the baptism Pin that each seeded Tree holds, with this id and Place. */
export const baptismPin = (id: string, placeId: string) =>
  pinInputSchema.parse({
    address: '1 Church Street',
    date: '1850',
    eventType: 'baptism',
    id,
    notes: 'A private note',
    personId: PERSON,
    placeId,
    sources: 'A parish register',
  });

/**
 * Two Accounts, `a` and `b`, each with a Tree that holds one Person, one Place and one Pin. The Place
 * of `a` is at `latitudeA` and the Place of `b` at `latitudeB`. All data is synthetic.
 */
const seedTrees = async (latitudeA = -33.9, latitudeB = -26.2) => {
  const accounts = await addTreeAccounts(['a', 'b']);

  for (const [subject, latitude, pin] of [
    ['a', latitudeA, PIN],
    ['b', latitudeB, OTHER_PIN],
  ] as const) {
    const tree = await accounts.open(subject);

    await addPerson(tree, PERSON, 'Ana', `Smit ${subject}`);
    await tree.places.create({
      id: PLACE,
      latitude,
      longitude: 18.4,
      precision: 'town',
    } as never);
    await tree.pins.create(baptismPin(pin, PLACE));
  }

  return accounts;
};

/** An id of a Pin that no Tree holds. */
export const NO_PIN = '01900000-0000-7000-b000-0000000000d9';

/** Adds a residence Pin. `fields` give its id, date and Person, and may give its Place and address. */
export const addResidence = (
  tree: TreeRepository,
  fields: {
    address?: string;
    date: string;
    id: string;
    personId: string;
    placeId?: string;
  }
) =>
  tree.pins.create(pinInputSchema.parse({ ...fields, eventType: 'residence' }));

/**
 * Adds a Person with two residence Pins that have no Place, saved in an order that is not the date
 * order. The ids of the Pins end in `e0` and `e1`.
 */
export const addUnmappedPerson = async (
  tree: TreeRepository,
  id: string,
  givenNames: string
) => {
  await addPerson(tree, id, givenNames);

  for (const [n, date] of ['1860', '1850'].entries()) {
    await addResidence(tree, {
      date,
      id: `01900000-0000-7000-b000-0000000000e${n}`,
      personId: id,
    });
  }
};

/** The id of a Pin that has no Place, which `setupPlacelessPin` adds. */
export const NO_PLACE_PIN = '01900000-0000-7000-b000-0000000000d3';

/** Updates the seeded Pin to have no Place. */
export const removePinPlace = (tree: TreeRepository) =>
  tree.pins.update(
    pinInputSchema.parse({
      date: '1850',
      eventType: 'baptism',
      id: PIN,
      personId: PERSON,
    }),
    1
  );

/** Gives the seeded Place one name. */
export const nameThePlace = async (tree: TreeRepository, name: string) => {
  const place = await tree.places.get(PLACE as PlaceId);

  return tree.places.saveNames(
    placeNamesInputSchema.parse({ names: [{ name }], placeId: PLACE }),
    place!.version
  );
};

/** Swaps the store that the adapters hold for a copy with `override`, to make a read fail or miss. */
export const overrideStore = (store: object, override: object) => {
  adapters.current = {
    ...(adapters.current as object),
    store: { ...store, ...override },
  };
};

/** Seeds the two Trees and puts their adapters in `adapters`. */
export const setupRoute = async () => {
  const seeded = await seedTrees();

  adapters.current = { sessions: seeded.sessions, store: seeded.store };
  jar.get.mockReturnValue(undefined);

  return {
    ...seeded,
    signInAs: (subject: 'a' | 'b') =>
      jar.get.mockReturnValue({ value: seeded.tokens[subject] }),
  };
};

/** Seeds the Trees, adds a Pin with no Place to the Tree of `a` and signs in as `a`. */
export const setupPlacelessPin = async (date: string, personId = PERSON) => {
  const made = await setupRoute();
  const tree = await made.open('a');

  await addResidence(tree, { date, id: NO_PLACE_PIN, personId });
  made.signInAs('a');

  return { ...made, tree };
};
