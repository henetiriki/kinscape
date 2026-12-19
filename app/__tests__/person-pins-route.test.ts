import { beforeEach, describe, expect, it, vi } from 'vitest';

const jar = vi.hoisted(() => ({ get: vi.fn() }));
const adapters = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('@ks/server/adapters.mts', () => ({
  appAdapters: () => adapters.current,
}));

import { PERSON, PLACE, setupRoute } from '@ks/app/__tests__/pin-trees';
import { GET } from '@ks/app/data/people/[id]/pins/route';
import { pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// EXP-05, PIN-05, NFR-10. Data is synthetic.
const NO_PINS = '01900000-0000-7000-8000-0000000000a2';
const NO_PLACES = '01900000-0000-7000-8000-0000000000a5';
const THREE = '01900000-0000-7000-8000-0000000000a3';
const ONLY_IN_B = '01900000-0000-7000-8000-0000000000a4';
const NO_PERSON = '01900000-0000-7000-8000-0000000000a9';

const ask = (id: string) =>
  GET(new Request('https://x'), { params: Promise.resolve({ id }) });

const setup = () => setupRoute(adapters, jar);

type Body = {
  person: Record<string, unknown>;
  pins: {
    chain: unknown[];
    date1: string;
    id: string;
    placeName?: string;
  }[];
  unmapped: { date1: string; id: string }[];
};
type Setup = Awaited<ReturnType<typeof setup>>;

/** A Person of `a` with three Pins, saved in an order that is not the date order. */
const withThree = async ({ open }: Setup) => {
  const tree = await open('a');

  await tree.persons.create({
    givenNames: 'Berta',
    id: THREE,
    surname: 'Smit a',
  } as never);

  for (const [n, date] of ['AFT 1850', '1850', 'BEF 1850'].entries()) {
    await tree.pins.create(
      pinInputSchema.parse({
        date,
        eventType: 'residence',
        id: `01900000-0000-7000-b000-0000000000e${n}`,
        personId: THREE,
        placeId: PLACE,
      })
    );
  }
};

beforeEach(() => {
  vi.clearAllMocks();
  jar.get.mockReturnValue(undefined);
});

describe('GET /data/people/{id}/pins', () => {
  // NFR-03
  it('answers 401 with no body when there is no session', async () => {
    await setup();

    const response = await ask(PERSON);

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
  });

  // EXP-05, PIN-05
  it('sends the Person and the Pins in date order, each with its chain', async () => {
    const made = await setup();

    await withThree(made);
    made.signInAs('a');

    const response = await ask(THREE);
    const body = (await response.json()) as Body;

    expect(response.status).toBe(200);
    expect(body.person).toMatchObject({
      givenNames: 'Berta',
      id: THREE,
      surname: 'Smit a',
    });
    expect(body.pins.map(({ date1 }) => date1)).toEqual([
      '1850',
      '1850',
      '1850',
    ]);
    expect(body.pins.map(({ chain }) => chain.length > 0)).toEqual([
      true,
      true,
      true,
    ]);
    expect(body.pins.map(({ id }: Record<string, unknown>) => id)).toEqual([
      '01900000-0000-7000-b000-0000000000e2',
      '01900000-0000-7000-b000-0000000000e1',
      '01900000-0000-7000-b000-0000000000e0',
    ]);
  });

  // EXP-05, NFR-10
  it('sends no note, source or address of a Pin', async () => {
    const { signInAs } = await setup();

    signInAs('a');

    const response = await ask(PERSON);
    const text = JSON.stringify(await response.json());

    expect(response.status).toBe(200);
    expect(text).not.toMatch(/private note|parish register|Church Street/);
  });

  // EXP-05
  it('sends the Place name of each Pin', async () => {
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
    made.signInAs('a');

    const body = (await (await ask(PERSON)).json()) as Body;

    expect(body.pins.map(({ placeName }) => placeName)).toEqual(['Kaapstad']);
  });

  // EXP-05
  it('sends the Person and an empty list for a Person with no Pins', async () => {
    const made = await setup();

    await (
      await made.open('a')
    ).persons.create({
      givenNames: 'Carl',
      id: NO_PINS,
      surname: 'Smit a',
    } as never);
    made.signInAs('a');

    const response = await ask(NO_PINS);
    const body = (await response.json()) as Body;

    expect(response.status).toBe(200);
    expect(body.person).toMatchObject({ givenNames: 'Carl', id: NO_PINS });
    expect(body.pins).toEqual([]);
    expect(body.unmapped).toEqual([]);
  });

  // NFR-10
  it('answers 404 with no body for no Person and a Person of another Tree', async () => {
    const made = await setup();

    await (
      await made.open('b')
    ).persons.create({
      givenNames: 'Dirk',
      id: ONLY_IN_B,
      surname: 'Smit b',
    } as never);
    made.signInAs('a');

    for (const id of [NO_PERSON, ONLY_IN_B]) {
      const response = await ask(id);

      expect(response.status).toBe(404);
      expect(await response.text()).toBe('');
    }
  });

  // NFR-10
  it('answers 404 with no body and reads no data for an id that is no UUID', async () => {
    const { signInAs, store } = await setup();
    const reads = [
      vi.spyOn(store, 'findPerson'),
      vi.spyOn(store, 'listPersonPins'),
      vi.spyOn(store, 'findPlace'),
      vi.spyOn(store, 'findPlaceNames'),
    ];

    signInAs('a');

    const response = await ask('not-a-uuid');

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');

    for (const read of reads) {
      expect(read).not.toHaveBeenCalled();
    }
  });

  // NFR-03
  it('sets Cache-Control to private, no-store', async () => {
    const { signInAs } = await setup();

    signInAs('a');

    expect((await ask(PERSON)).headers.get('Cache-Control')).toBe(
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

    const response = await ask(PERSON);

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
  });

  // PIN-05, PIN-10
  it('gives a Pin with no Place the Place of the previous Pin, with an empty chain, and asks for no Place for it', async () => {
    const made = await setup();
    const tree = await made.open('a');

    await tree.pins.create(
      pinInputSchema.parse({
        date: '1851',
        eventType: 'residence',
        id: '01900000-0000-7000-b000-0000000000d3',
        personId: PERSON,
      })
    );
    made.signInAs('a');

    const get = vi.spyOn(made.store, 'findPlace');
    const body = (await (await ask(PERSON)).json()) as Body;

    expect(body.pins.map(({ id }) => id)).toEqual([
      '01900000-0000-7000-b000-0000000000d1',
      '01900000-0000-7000-b000-0000000000d3',
    ]);
    expect(body.pins[1]).toMatchObject({
      chain: [],
      inferredFrom: '01900000-0000-7000-b000-0000000000d1',
      placeId: PLACE,
    });
    expect(body.unmapped).toEqual([]);
    expect(get).toHaveBeenCalledTimes(1);
  });

  // PIN-10
  it('lists the Pins of a Person with no Pin with a Place as Unmapped pins, in date order', async () => {
    const made = await setup();
    const tree = await made.open('a');

    await tree.persons.create({
      givenNames: 'Carl',
      id: NO_PLACES,
      surname: 'Smit a',
    } as never);

    for (const [n, date] of ['1860', '1850'].entries()) {
      await tree.pins.create(
        pinInputSchema.parse({
          date,
          eventType: 'residence',
          id: `01900000-0000-7000-b000-0000000000e${n}`,
          personId: NO_PLACES,
        })
      );
    }

    made.signInAs('a');

    const get = vi.spyOn(made.store, 'findPlace');
    const body = (await (await ask(NO_PLACES)).json()) as Body;

    expect(body.pins).toEqual([]);
    expect(body.unmapped.map(({ date1 }) => date1)).toEqual(['1850', '1860']);
    expect(JSON.stringify(body.unmapped)).not.toMatch(/placeId|latitude|chain/);
    expect(get).not.toHaveBeenCalled();
  });

  // PIN-10
  it('lists a Pin as unmapped after an update removes the only Place of its Person', async () => {
    const made = await setup();
    const tree = await made.open('a');

    await tree.pins.update(
      pinInputSchema.parse({
        date: '1850',
        eventType: 'baptism',
        id: '01900000-0000-7000-b000-0000000000d1',
        personId: PERSON,
      }),
      1
    );
    made.signInAs('a');

    const body = (await (await ask(PERSON)).json()) as Body;

    expect(body.pins).toEqual([]);
    expect(body.unmapped.map(({ id }) => id)).toEqual([
      '01900000-0000-7000-b000-0000000000d1',
    ]);
  });

  // Risks
  it('omits a Pin whose Place is missing', async () => {
    const { signInAs, store } = await setup();

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: { ...store, findPlace: async () => undefined },
    };

    const body = (await (await ask(PERSON)).json()) as Body;

    expect(body.pins).toEqual([]);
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
        listPersonPins: async () => {
          throw new TypeError('Ana Smit, born 1820');
        },
      },
    };

    const response = await ask(PERSON);

    expect(response.status).toBe(500);
    expect(await response.text()).toBe('');
    expect(JSON.stringify(error.mock.calls)).not.toMatch(/Ana|Smit|1820/);
    expect(JSON.stringify(error.mock.calls)).toContain('TypeError');
  });
});
