import { beforeEach, describe, expect, it, vi } from 'vitest';

const jar = vi.hoisted(() => ({ get: vi.fn() }));
const adapters = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('@ks/server/adapters.mts', () => ({
  appAdapters: () => adapters.current,
}));

import { PLACE, seedTrees } from '@ks/app/__tests__/pin-trees';
import { GET } from '@ks/app/data/places/route';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';
import { openTree } from '@ks/server/trees/repository.mts';

// EXP-04, NFR-03, NFR-10. Data is synthetic.

const OTHER_PLACE = '01900000-0000-7000-a000-0000000000c2';

const setup = async () => {
  const { sessions, store, tokens } = await seedTrees();

  adapters.current = { sessions, store };

  const nameThe = async (subject: 'a' | 'b', placeId: string) => {
    const opened = await openTree({ sessions, store }, tokens[subject]);

    if (!opened.ok) {
      throw new Error('open failed');
    }

    return opened.value.places.saveNames(
      placeNamesInputSchema.parse({
        names: [
          { from: '2021', name: 'Gqeberha' },
          { name: `Port Elizabeth ${subject}`, to: '2021' },
        ],
        placeId,
      }),
      1
    );
  };

  return {
    nameThe,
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

describe('GET /data/places', () => {
  // NFR-03
  it('answers 401 with no body when there is no session', async () => {
    await setup();

    const response = await GET();

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
  });

  // EXP-04
  it('sends each named Place with its point, version and names, and leaves out a Place with no name', async () => {
    const { nameThe, sessions, signInAs, store, tokens } = await setup();
    const opened = await openTree({ sessions, store }, tokens.a);

    if (!opened.ok) {
      throw new Error('open failed');
    }

    await opened.value.places.create({
      id: OTHER_PLACE,
      latitude: -26.2,
      longitude: 28,
      precision: 'town',
    } as never);
    await nameThe('a', PLACE);
    signInAs('a');

    const response = await GET();
    const body = (await response.json()) as {
      id: string;
      latitude: number;
      longitude: number;
      names: { from?: { date1: string }; name: string }[];
      precision: string;
      version: number;
    }[];

    expect(response.status).toBe(200);
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({
      id: PLACE,
      latitude: -33.9,
      longitude: 18.4,
      precision: 'town',
      version: 2,
    });
    expect(body[0].names.map(name => name.name)).toEqual([
      'Port Elizabeth a',
      'Gqeberha',
    ]);
    expect(body[0].names[1].from?.date1).toBe('2021');
  });

  // EXP-04
  it('leaves a Place out after a save with no names', async () => {
    const { sessions, signInAs, store, tokens } = await setup();
    const opened = await openTree({ sessions, store }, tokens.a);

    if (!opened.ok) {
      throw new Error('open failed');
    }

    await opened.value.places.saveNames(
      placeNamesInputSchema.parse({
        names: [{ name: 'Gqeberha' }],
        placeId: PLACE,
      }),
      1
    );
    await opened.value.places.saveNames(
      placeNamesInputSchema.parse({ names: [], placeId: PLACE }),
      2
    );
    signInAs('a');

    expect(await (await GET()).json()).toEqual([]);
  });

  // NFR-10
  it('sends each Account only the names of its own Tree', async () => {
    const { nameThe, signInAs } = await setup();

    await nameThe('a', PLACE);
    signInAs('b');

    expect(await (await GET()).json()).toEqual([]);

    await nameThe('b', PLACE);

    const forB = (await (await GET()).json()) as {
      names: { name: string }[];
    }[];

    expect(forB.flatMap(place => place.names.map(name => name.name))).toEqual([
      'Port Elizabeth b',
      'Gqeberha',
    ]);
  });

  // NFR-03
  it('sets Cache-Control to private, no-store', async () => {
    const { signInAs } = await setup();

    signInAs('a');

    expect((await GET()).headers.get('Cache-Control')).toBe(
      'private, no-store'
    );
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
        listPlaceNames: async () => {
          throw new TypeError('Gqeberha');
        },
      },
    };

    const response = await GET();

    expect(response.status).toBe(500);
    expect(await response.text()).toBe('');
    expect(JSON.stringify(error.mock.calls)).not.toMatch(/Gqeberha/);
  });
});
