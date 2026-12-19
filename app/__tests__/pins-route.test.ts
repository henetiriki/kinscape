import { beforeEach, describe, expect, it, vi } from 'vitest';

const jar = vi.hoisted(() => ({ get: vi.fn() }));
const adapters = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('@ks/server/adapters.mts', () => ({
  appAdapters: () => adapters.current,
}));

import {
  OTHER_PIN,
  PERSON,
  PIN,
  PLACE,
  seedTrees,
} from '@ks/app/__tests__/pin-trees';
import { GET } from '@ks/app/data/pins/route';
import { pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';
import { openTree } from '@ks/server/trees/repository.mts';

// PIN-02, NFR-01, NFR-03, NFR-10. Data is synthetic.

const MAP_PIN_KEYS = [
  'date1',
  'eventType',
  'id',
  'latitude',
  'longitude',
  'personId',
  'placeId',
  'qualifier',
  'span',
];

const NO_PLACE_PIN = '01900000-0000-7000-b000-0000000000d3';
const OTHER_PLACE = '01900000-0000-7000-a000-0000000000c2';
const LONELY = '01900000-0000-7000-8000-0000000000a3';

type TreeBody = {
  pins: Record<string, unknown>[];
  unmapped: Record<string, unknown>[];
};

const setup = async () => {
  const { sessions, store, tokens } = await seedTrees();

  adapters.current = { sessions, store };

  return {
    /** The opened Tree of `subject`, to add rows that the seed lacks. */
    open: async (subject: 'a' | 'b') => {
      const opened = await openTree({ sessions, store }, tokens[subject]);

      if (!opened.ok) {
        throw new Error('open failed');
      }

      return opened.value;
    },
    sessions,
    signInAs: (subject: 'a' | 'b') =>
      jar.get.mockReturnValue({ value: tokens[subject] }),
    store,
    tokens,
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  jar.get.mockReturnValue(undefined);
});

describe('GET /data/pins', () => {
  // NFR-03
  it('answers 401 with no body when there is no session', async () => {
    await setup();

    const response = await GET();

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
  });

  // NFR-01, NFR-03
  it('sends each Pin with only its id, Place id, position, span, event type and dates', async () => {
    const { signInAs } = await setup();

    signInAs('a');

    const response = await GET();
    const { pins: body, unmapped } = (await response.json()) as TreeBody;

    expect(response.status).toBe(200);
    expect(unmapped).toEqual([]);
    expect(body).toHaveLength(1);
    expect(Object.keys(body[0]).sort()).toEqual(MAP_PIN_KEYS);
    expect(body[0]).toMatchObject({
      date1: '1850',
      eventType: 'baptism',
      id: PIN,
      latitude: -33.9,
      longitude: 18.4,
      personId: PERSON,
      placeId: PLACE,
    });
    expect(JSON.stringify(body)).not.toMatch(
      /Church Street|private note|parish register|Ana|Smit/
    );
  });

  // PIN-02
  it('adds date2 for a Pin with two dates', async () => {
    const { open, signInAs } = await setup();

    await (
      await open('a')
    ).pins.create(
      pinInputSchema.parse({
        date: 'BET 1890 AND 1905',
        eventType: 'residence',
        id: '01900000-0000-7000-b000-0000000000d3',
        personId: PERSON,
        placeId: PLACE,
      })
    );
    signInAs('a');

    const { pins: body } = (await (await GET()).json()) as TreeBody;
    const range = body.find(pin => pin.date2 !== undefined);

    expect(Object.keys(range ?? {}).sort()).toEqual(
      [...MAP_PIN_KEYS, 'date2'].sort()
    );
    expect(range).toMatchObject({
      date1: '1890',
      date2: '1905',
      qualifier: 'BET',
    });
  });

  // PIN-10
  it('gives a Pin with no Place the Place of the previous Pin, and the Pin that gave it', async () => {
    const made = await setup();

    await (
      await made.open('a')
    ).pins.create(
      pinInputSchema.parse({
        date: '1851',
        eventType: 'residence',
        id: NO_PLACE_PIN,
        personId: PERSON,
      })
    );
    made.signInAs('a');

    const { pins, unmapped } = (await (await GET()).json()) as TreeBody;
    const inferred = pins.find(({ id }) => id === NO_PLACE_PIN);

    expect(unmapped).toEqual([]);
    expect(pins).toHaveLength(2);
    expect(inferred).toMatchObject({
      inferredFrom: PIN,
      latitude: -33.9,
      longitude: 18.4,
      placeId: PLACE,
    });
    expect(Object.keys(inferred ?? {}).sort()).toEqual(
      [...MAP_PIN_KEYS, 'inferredFrom'].sort()
    );
  });

  // PIN-10
  it('moves the inferred Place on the next read when the Pin that gives it moves', async () => {
    const made = await setup();
    const tree = await made.open('a');

    await tree.places.create({
      id: OTHER_PLACE,
      latitude: -32.2,
      longitude: 25.6,
      precision: 'town',
    } as never);
    await tree.pins.create(
      pinInputSchema.parse({
        date: '1851',
        eventType: 'residence',
        id: NO_PLACE_PIN,
        personId: PERSON,
      })
    );
    made.signInAs('a');

    const before = (await (await GET()).json()) as TreeBody;

    await tree.pins.update(
      pinInputSchema.parse({
        address: '1 Church Street',
        date: '1850',
        eventType: 'baptism',
        id: PIN,
        notes: 'A private note',
        personId: PERSON,
        placeId: OTHER_PLACE,
        sources: 'A parish register',
      }),
      1
    );

    const after = (await (await GET()).json()) as TreeBody;
    const placeOf = (body: TreeBody) =>
      body.pins.find(({ id }) => id === NO_PLACE_PIN)?.placeId;

    expect(placeOf(before)).toBe(PLACE);
    expect(placeOf(after)).toBe(OTHER_PLACE);
  });

  // PIN-10, D3
  it('lists each Pin of a Person with no Pin with a Place as an Unmapped pin, with no MapPin', async () => {
    const made = await setup();
    const tree = await made.open('a');

    await tree.persons.create({
      givenNames: 'Berta',
      id: LONELY,
      surname: 'Smit a',
    } as never);

    for (const [n, date] of ['1860', '1850'].entries()) {
      await tree.pins.create(
        pinInputSchema.parse({
          date,
          eventType: 'residence',
          id: `01900000-0000-7000-b000-0000000000e${n}`,
          personId: LONELY,
        })
      );
    }

    made.signInAs('a');

    const { pins, unmapped } = (await (await GET()).json()) as TreeBody;

    expect(pins.map(({ id }) => id)).toEqual([PIN]);
    expect(unmapped.map(({ id }) => id).sort()).toEqual([
      '01900000-0000-7000-b000-0000000000e0',
      '01900000-0000-7000-b000-0000000000e1',
    ]);
    expect(Object.keys(unmapped[0]).sort()).toEqual([
      'date1',
      'eventType',
      'id',
      'personId',
      'qualifier',
      'span',
    ]);
    expect(JSON.stringify(unmapped)).not.toMatch(/placeId|latitude|longitude/);
  });

  // PIN-10
  it('lists each Pin of a Person as an Unmapped pin after an update removes the only Place', async () => {
    const made = await setup();
    const tree = await made.open('a');

    made.signInAs('a');
    await tree.pins.update(
      pinInputSchema.parse({
        date: '1850',
        eventType: 'baptism',
        id: PIN,
        personId: PERSON,
      }),
      1
    );

    const { pins, unmapped } = (await (await GET()).json()) as TreeBody;

    expect(pins).toEqual([]);
    expect(unmapped.map(({ id }) => id)).toEqual([PIN]);
  });

  // NFR-01, M4 scale
  it('reads the list of Pins once and the list of Places once for 10,000 Pins', async () => {
    const { signInAs, store } = await setup();
    const listPins = vi.fn(
      async (scope: Parameters<typeof store.listPins>[0]) => {
        const [row] = await store.listPins(scope);

        return Array.from({ length: 10_000 }, (_, n) => ({
          ...row,
          id: `01900000-0000-7000-c000-${String(n).padStart(12, '0')}`,
        }));
      }
    );
    const listPlaces = vi.spyOn(store, 'listPlaces');
    const findPlace = vi.spyOn(store, 'findPlace');

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: { ...store, listPins },
    };

    const { pins } = (await (await GET()).json()) as TreeBody;

    expect(pins).toHaveLength(10_000);
    expect(listPins).toHaveBeenCalledTimes(1);
    expect(listPlaces).toHaveBeenCalledTimes(1);
    expect(findPlace).not.toHaveBeenCalled();
  });

  // NFR-10
  it('sends each Account only the Pins of its own Tree', async () => {
    const { signInAs } = await setup();

    signInAs('a');

    const forA = (await (await GET()).json()) as TreeBody;

    signInAs('b');

    const forB = (await (await GET()).json()) as TreeBody;

    expect(forA.pins.map(pin => pin.id)).toEqual([PIN]);
    expect(forB.pins.map(pin => pin.id)).toEqual([OTHER_PIN]);
  });

  // NFR-03
  it('sets Cache-Control to private, no-store', async () => {
    const { signInAs } = await setup();

    signInAs('a');

    expect((await GET()).headers.get('Cache-Control')).toBe(
      'private, no-store'
    );
  });

  // D3
  it('answers 401 with no body when the session has no Tree', async () => {
    const { signInAs, store } = await setup();

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: { ...store, findTrees: async () => [] },
    };

    const response = await GET();

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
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
        listPins: async () => {
          throw new TypeError('Ana Smit, born 1820');
        },
      },
    };

    const response = await GET();

    expect(response.status).toBe(500);
    expect(await response.text()).toBe('');
    expect(error).toHaveBeenCalledTimes(1);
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
        listPlaces: async () => {
          throw 'Ana Smit, born 1820';
        },
      },
    };

    expect((await GET()).status).toBe(500);
    expect(error).toHaveBeenCalledWith('Pins route failed:', 'unknown');
  });
});
