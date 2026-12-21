import { describe, expect, it, vi } from 'vitest';

import {
  addPerson,
  addResidence,
  addUnmappedPerson,
  nameThePlace,
  overrideStore,
  PERSON,
  PLACE,
  removePinPlace,
  setupPlacelessPin,
  setupRoute,
} from '@ks/app/__tests__/pin-trees';
import {
  noSessionCase,
  noStoreCase,
  noTreeCase,
  readThrowsCase,
} from '@ks/app/__tests__/route-cases';
import { GET } from '@ks/app/data/people/[id]/pins/route';

// EXP-05, PIN-05, NFR-10. Data is synthetic.
const NO_PINS = '01900000-0000-7000-8000-0000000000a2';
const NO_PLACES = '01900000-0000-7000-8000-0000000000a5';
const THREE = '01900000-0000-7000-8000-0000000000a3';
const ONLY_IN_B = '01900000-0000-7000-8000-0000000000a4';
const NO_PERSON = '01900000-0000-7000-8000-0000000000a9';

const ask = (id: string) =>
  GET(new Request('https://x'), { params: Promise.resolve({ id }) });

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
type Setup = Awaited<ReturnType<typeof setupRoute>>;

/** A Person of `a` with three Pins, saved in an order that is not the date order. */
const withThree = async ({ open }: Setup) => {
  const tree = await open('a');

  await addPerson(tree, THREE, 'Berta');

  for (const [n, date] of ['AFT 1850', '1850', 'BEF 1850'].entries()) {
    await addResidence(tree, {
      date,
      id: `01900000-0000-7000-b000-0000000000e${n}`,
      personId: THREE,
      placeId: PLACE,
    });
  }
};

describe('GET /data/people/{id}/pins', () => {
  // NFR-03
  noSessionCase(() => ask(PERSON));

  // EXP-05, PIN-05
  it('sends the Person and the Pins in date order, each with its chain', async () => {
    const made = await setupRoute();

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
    const { signInAs } = await setupRoute();

    signInAs('a');

    const response = await ask(PERSON);
    const text = JSON.stringify(await response.json());

    expect(response.status).toBe(200);
    expect(text).not.toMatch(/private note|parish register|Church Street/);
  });

  // EXP-05
  it('sends the Place name of each Pin', async () => {
    const made = await setupRoute();

    await nameThePlace(await made.open('a'), 'Kaapstad');
    made.signInAs('a');

    const body = (await (await ask(PERSON)).json()) as Body;

    expect(body.pins.map(({ placeName }) => placeName)).toEqual(['Kaapstad']);
  });

  // EXP-05
  it('sends the Person and an empty list for a Person with no Pins', async () => {
    const made = await setupRoute();

    await addPerson(await made.open('a'), NO_PINS, 'Carl');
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
    const made = await setupRoute();

    await addPerson(await made.open('b'), ONLY_IN_B, 'Dirk', 'Smit b');
    made.signInAs('a');

    for (const id of [NO_PERSON, ONLY_IN_B]) {
      const response = await ask(id);

      expect(response.status).toBe(404);
      expect(await response.text()).toBe('');
    }
  });

  // NFR-10
  it('answers 404 with no body and reads no data for an id that is no UUID', async () => {
    const { signInAs, store } = await setupRoute();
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
  noStoreCase(() => ask(PERSON));

  // #538 plan D3
  noTreeCase(() => ask(PERSON));

  // PIN-05, PIN-10
  it('gives a Pin with no Place the Place of the previous Pin, with an empty chain, and asks for no Place for it', async () => {
    const made = await setupPlacelessPin('1851');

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
    const made = await setupRoute();
    const tree = await made.open('a');

    await addUnmappedPerson(tree, NO_PLACES, 'Carl');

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
    const made = await setupRoute();
    const tree = await made.open('a');

    await removePinPlace(tree);
    made.signInAs('a');

    const body = (await (await ask(PERSON)).json()) as Body;

    expect(body.pins).toEqual([]);
    expect(body.unmapped.map(({ id }) => id)).toEqual([
      '01900000-0000-7000-b000-0000000000d1',
    ]);
  });

  // Risks
  it('omits a Pin whose Place is missing', async () => {
    const { signInAs, store } = await setupRoute();

    signInAs('a');
    overrideStore(store, { findPlace: async () => undefined });

    const body = (await (await ask(PERSON)).json()) as Body;

    expect(body.pins).toEqual([]);
  });

  // NFR-03
  readThrowsCase(() => ask(PERSON), 'listPersonPins');
});
