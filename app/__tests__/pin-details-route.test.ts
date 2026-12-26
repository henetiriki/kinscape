import { describe, expect, it, vi } from 'vitest';

import {
  addPerson,
  addResidence,
  nameThePlace,
  NO_PLACE_PIN,
  overrideStore,
  PERSON,
  PIN,
  PLACE,
  setupPlacelessPin,
  setupRoute,
} from '@ks/app/__tests__/pin-trees';
import {
  bodyForA,
  missingRowCase,
  noSessionCase,
  noStoreCase,
  noTreeCase,
  readThrowsCase,
  readThrowsNonErrorCase,
  sameNotFoundCase,
} from '@ks/app/__tests__/route-cases';
import { GET } from '@ks/app/data/pins/[id]/route';
import { pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';

// PIN-02, NFR-03, NFR-10. Data is synthetic.
const LONELY = '01900000-0000-7000-8000-0000000000a3';

const ask = (id: string) =>
  GET(new Request('https://x'), { params: Promise.resolve({ id }) });

describe('GET /data/pins/{id}', () => {
  // NFR-03
  noSessionCase(() => ask(PIN));

  // PIN-02, PIN-05, NFR-10
  it('sends only the names, the event type, the address, the precision and the chain', async () => {
    const body = await bodyForA(() => ask(PIN));

    expect(Object.keys(body).sort()).toEqual([
      'address',
      'chain',
      'eventType',
      'givenNames',
      'placeNames',
      'placeVersion',
      'precision',
      'surname',
    ]);
    expect(body).toEqual({
      address: '1 Church Street',
      chain: expect.any(Array),
      eventType: 'baptism',
      givenNames: 'Ana',
      placeNames: [],
      placeVersion: expect.any(Number),
      precision: 'town',
      surname: 'Smit a',
    });
    expect(JSON.stringify(body)).not.toMatch(
      /private note|parish register|1850|01900000/
    );
  });

  // PIN-05, PIN-10
  it('answers a Pin with an inferred Place with its own address, the precision and names of that Place, and an empty chain', async () => {
    const made = await setupRoute();
    const tree = await made.open('a');

    await tree.pins.create(
      pinInputSchema.parse({
        address: '2 Market Square',
        date: '1851',
        eventType: 'residence',
        id: NO_PLACE_PIN,
        personId: PERSON,
      })
    );
    made.signInAs('a');

    const response = await ask(NO_PLACE_PIN);
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(body).toEqual({
      address: '2 Market Square',
      chain: [],
      eventType: 'residence',
      givenNames: 'Ana',
      placeNames: [],
      placeVersion: expect.any(Number),
      precision: 'town',
      surname: 'Smit a',
    });
  });

  // PIN-10
  it('sends the names of the inferred Place', async () => {
    const made = await setupRoute();
    const tree = await made.open('a');

    await nameThePlace(tree, 'Kaapstad');
    await addResidence(tree, {
      date: '1851',
      id: NO_PLACE_PIN,
      personId: PERSON,
    });
    made.signInAs('a');

    const body = (await (await ask(NO_PLACE_PIN)).json()) as {
      placeNames: { name: string }[];
    };

    expect(body.placeNames).toMatchObject([{ name: 'Kaapstad' }]);
  });

  // PIN-10
  it('reads the Pins of the Person of the Pin only, not of the Tree', async () => {
    const made = await setupPlacelessPin('1851');

    const person = vi.spyOn(made.store, 'listPersonPins');
    const all = vi.spyOn(made.store, 'listPins');

    expect((await ask(NO_PLACE_PIN)).status).toBe(200);
    expect(person).toHaveBeenCalledTimes(1);
    expect(person).toHaveBeenCalledWith(
      expect.objectContaining({ personId: PERSON })
    );
    expect(all).not.toHaveBeenCalled();
  });

  // PIN-02, B1704: the Person and the Place do not depend on each other, and each read is a round trip.
  it('starts the read of the Place while the read of the Person is open', async () => {
    const { signInAs, store } = await setupRoute();
    const started: string[] = [];
    let release = () => {};
    const gate = new Promise<void>(resolve => {
      release = resolve;
    });

    signInAs('a');
    overrideStore(store, {
      findPerson: async (input: never) => {
        started.push('person');
        await gate;

        return store.findPerson(input);
      },
      findPlace: async (input: never) => {
        started.push('place');

        return store.findPlace(input);
      },
    });

    const pending = ask(PIN);

    await vi.waitFor(() =>
      expect([...started].sort()).toEqual(['person', 'place'])
    );
    release();

    expect((await pending).status).toBe(200);
  });

  // PIN-10
  it('answers 404 with no body for an Unmapped pin', async () => {
    const made = await setupRoute();
    const tree = await made.open('a');

    await addPerson(tree, LONELY, 'Berta');
    await addResidence(tree, {
      date: '1851',
      id: NO_PLACE_PIN,
      personId: LONELY,
    });
    made.signInAs('a');

    const response = await ask(NO_PLACE_PIN);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');
  });

  // NFR-10
  sameNotFoundCase(ask);

  // NFR-03
  noStoreCase(() => ask(PIN));

  // #538 plan D3
  noTreeCase(() => ask(PIN));

  // Risks
  missingRowCase(() => ask(PIN), 'the Person of the Pin is', 'findPerson');

  // Risks
  missingRowCase(() => ask(PIN), 'the Place of the Pin is', 'findPlace');

  // EXP-04
  missingRowCase(
    () => ask(PIN),
    'the names of the Place are',
    'findPlaceNames'
  );

  // EXP-04: the names and the version come from one read of the names.
  it('sends the names of the Place with the version of the same read', async () => {
    const { signInAs, store } = await setupRoute();

    signInAs('a');
    overrideStore(store, {
      findPlaceNames: async () => ({
        names: [{ name: 'Port Elizabeth' }],
        placeId: PLACE,
        version: 7,
      }),
    });

    const body = (await (await ask(PIN)).json()) as Record<string, unknown>;

    expect(body.placeNames).toEqual([{ name: 'Port Elizabeth' }]);
    expect(body.placeVersion).toBe(7);
  });

  // NFR-03
  readThrowsCase(() => ask(PIN), 'findPin');

  // NFR-03
  readThrowsNonErrorCase(
    () => ask(PIN),
    'findPin',
    'Pin details route failed:'
  );
});
