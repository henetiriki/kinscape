import { beforeEach, describe, expect, it, vi } from 'vitest';

const jar = vi.hoisted(() => ({ get: vi.fn() }));
const adapters = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('@ks/server/adapters.mts', () => ({
  appAdapters: () => adapters.current,
}));

import {
  NO_PIN,
  OTHER_PIN,
  PERSON,
  PIN,
  PLACE,
  setupRoute,
} from '@ks/app/__tests__/pin-trees';
import { GET } from '@ks/app/data/pins/[id]/route';
import { pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// PIN-02, NFR-03, NFR-10. Data is synthetic.
const NO_PLACE_PIN = '01900000-0000-7000-b000-0000000000d3';
const LONELY = '01900000-0000-7000-8000-0000000000a3';

const ask = (id: string) =>
  GET(new Request('https://x'), { params: Promise.resolve({ id }) });

const setup = () => setupRoute(adapters, jar);

beforeEach(() => {
  vi.clearAllMocks();
  jar.get.mockReturnValue(undefined);
});

describe('GET /data/pins/{id}', () => {
  // NFR-03
  it('answers 401 with no body when there is no session', async () => {
    await setup();

    const response = await ask(PIN);

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
  });

  // PIN-02, PIN-05, NFR-10
  it('sends only the names, the event type, the address, the precision and the chain', async () => {
    const { signInAs } = await setup();

    signInAs('a');

    const response = await ask(PIN);
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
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
    const made = await setup();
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
    const made = await setup();
    const tree = await made.open('a');
    const place = await tree.places.get(
      PLACE as Parameters<typeof tree.places.get>[0]
    );

    await tree.places.saveNames(
      placeNamesInputSchema.parse({
        names: [{ name: 'Kaapstad' }],
        placeId: PLACE,
      }),
      place!.version
    );
    await tree.pins.create(
      pinInputSchema.parse({
        date: '1851',
        eventType: 'residence',
        id: NO_PLACE_PIN,
        personId: PERSON,
      })
    );
    made.signInAs('a');

    const body = (await (await ask(NO_PLACE_PIN)).json()) as {
      placeNames: { name: string }[];
    };

    expect(body.placeNames).toMatchObject([{ name: 'Kaapstad' }]);
  });

  // PIN-10
  it('reads the Pins of the Person of the Pin only, not of the Tree', async () => {
    const made = await setup();
    const tree = await made.open('a');

    await tree.pins.create(
      pinInputSchema.parse({
        date: '1851',
        eventType: 'residence',
        id: NO_PLACE_PIN,
        personId: PERSON,
      })
    );
    made.signInAs('a');

    const person = vi.spyOn(made.store, 'listPersonPins');
    const all = vi.spyOn(made.store, 'listPins');

    expect((await ask(NO_PLACE_PIN)).status).toBe(200);
    expect(person).toHaveBeenCalledTimes(1);
    expect(person).toHaveBeenCalledWith(
      expect.objectContaining({ personId: PERSON })
    );
    expect(all).not.toHaveBeenCalled();
  });

  // PIN-10
  it('answers 404 with no body for an Unmapped pin', async () => {
    const made = await setup();
    const tree = await made.open('a');

    await tree.persons.create({
      givenNames: 'Berta',
      id: LONELY,
      surname: 'Smit a',
    } as never);
    await tree.pins.create(
      pinInputSchema.parse({
        date: '1851',
        eventType: 'residence',
        id: NO_PLACE_PIN,
        personId: LONELY,
      })
    );
    made.signInAs('a');

    const response = await ask(NO_PLACE_PIN);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');
  });

  // NFR-10
  it('answers the same 404 with no body for no UUID, no Pin and a Pin of another Tree', async () => {
    const { signInAs } = await setup();

    signInAs('a');

    for (const id of ['not-a-uuid', NO_PIN, OTHER_PIN]) {
      const response = await ask(id);

      expect(response.status).toBe(404);
      expect(await response.text()).toBe('');
    }
  });

  // NFR-03
  it('sets Cache-Control to private, no-store', async () => {
    const { signInAs } = await setup();

    signInAs('a');

    expect((await ask(PIN)).headers.get('Cache-Control')).toBe(
      'private, no-store'
    );
  });

  // #538 plan D3
  it('answers 401 with no body when the session has no Tree', async () => {
    const { signInAs, store } = await setup();

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: { ...store, findTrees: async () => [] },
    };

    const response = await ask(PIN);

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
  });

  // Risks
  it('answers 404 with no body when the Person of the Pin is missing', async () => {
    const { signInAs, store } = await setup();

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: { ...store, findPerson: async () => undefined },
    };

    const response = await ask(PIN);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');
  });

  // Risks
  it('answers 404 with no body when the Place of the Pin is missing', async () => {
    const { signInAs, store } = await setup();

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: { ...store, findPlace: async () => undefined },
    };

    const response = await ask(PIN);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');
  });

  // EXP-04
  it('answers 404 with no body when the names of the Place are missing', async () => {
    const { signInAs, store } = await setup();

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: { ...store, findPlaceNames: async () => undefined },
    };

    const response = await ask(PIN);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');
  });

  // EXP-04: the names and the version come from one read of the names.
  it('sends the names of the Place with the version of the same read', async () => {
    const { signInAs, store } = await setup();

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: {
        ...store,
        findPlaceNames: async () => ({
          names: [{ name: 'Port Elizabeth' }],
          placeId: PLACE,
          version: 7,
        }),
      },
    };

    const body = (await (await ask(PIN)).json()) as Record<string, unknown>;

    expect(body.placeNames).toEqual([{ name: 'Port Elizabeth' }]);
    expect(body.placeVersion).toBe(7);
  });

  // NFR-03
  it('answers 500 with no body and logs the error name only when a read throws', async () => {
    const { signInAs, store } = await setup();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: {
        ...store,
        findPin: async () => {
          throw new TypeError('Ana Smit, born 1820');
        },
      },
    };

    const response = await ask(PIN);

    expect(response.status).toBe(500);
    expect(await response.text()).toBe('');
    expect(JSON.stringify(error.mock.calls)).not.toMatch(/Ana|Smit|1820/);
    expect(JSON.stringify(error.mock.calls)).toContain('TypeError');
  });

  // NFR-03
  it('logs "unknown" when a read throws a value that is not an Error', async () => {
    const { signInAs, store } = await setup();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: {
        ...store,
        findPin: async () => {
          throw 'Ana Smit, born 1820';
        },
      },
    };

    expect((await ask(PIN)).status).toBe(500);
    expect(error).toHaveBeenCalledWith('Pin details route failed:', 'unknown');
  });
});
