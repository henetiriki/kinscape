import { describe, expect, it, vi } from 'vitest';

import {
  addResidence,
  addUnmappedPerson,
  NO_PLACE_PIN,
  OTHER_PIN,
  overrideStore,
  PERSON,
  PIN,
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
  readThrowsNonErrorCase,
} from '@ks/app/__tests__/route-cases';
import { GET } from '@ks/app/data/pins/route';
import { pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';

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

const OTHER_PLACE = '01900000-0000-7000-a000-0000000000c2';
const LONELY = '01900000-0000-7000-8000-0000000000a3';

type TreeBody = {
  pins: Record<string, unknown>[];
  unmapped: Record<string, unknown>[];
};

describe('GET /data/pins', () => {
  // NFR-03
  noSessionCase(GET);

  // NFR-01, NFR-03
  it('sends each Pin with only its id, Place id, position, span, event type and dates', async () => {
    const { signInAs } = await setupRoute();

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
    const { open, signInAs } = await setupRoute();

    await addResidence(await open('a'), {
      date: 'BET 1890 AND 1905',
      id: '01900000-0000-7000-b000-0000000000d3',
      personId: PERSON,
      placeId: PLACE,
    });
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
    await setupPlacelessPin('1851');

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
    const made = await setupRoute();
    const tree = await made.open('a');

    await tree.places.create({
      id: OTHER_PLACE,
      latitude: -32.2,
      longitude: 25.6,
      precision: 'town',
    } as never);
    await addResidence(tree, {
      date: '1851',
      id: NO_PLACE_PIN,
      personId: PERSON,
    });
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
    const made = await setupRoute();
    const tree = await made.open('a');

    await addUnmappedPerson(tree, LONELY, 'Berta');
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
    const made = await setupRoute();
    const tree = await made.open('a');

    made.signInAs('a');
    await removePinPlace(tree);

    const { pins, unmapped } = (await (await GET()).json()) as TreeBody;

    expect(pins).toEqual([]);
    expect(unmapped.map(({ id }) => id)).toEqual([PIN]);
  });

  // NFR-01, M4 scale
  it('reads the list of Pins once and the list of Places once for 10,000 Pins', async () => {
    const { signInAs, store } = await setupRoute();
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
    overrideStore(store, { listPins });

    const { pins } = (await (await GET()).json()) as TreeBody;

    expect(pins).toHaveLength(10_000);
    expect(listPins).toHaveBeenCalledTimes(1);
    expect(listPlaces).toHaveBeenCalledTimes(1);
    expect(findPlace).not.toHaveBeenCalled();
  });

  // NFR-10
  it('sends each Account only the Pins of its own Tree', async () => {
    const { signInAs } = await setupRoute();

    signInAs('a');

    const forA = (await (await GET()).json()) as TreeBody;

    signInAs('b');

    const forB = (await (await GET()).json()) as TreeBody;

    expect(forA.pins.map(pin => pin.id)).toEqual([PIN]);
    expect(forB.pins.map(pin => pin.id)).toEqual([OTHER_PIN]);
  });

  // NFR-03
  noStoreCase(GET);

  // D3
  noTreeCase(GET);

  // NFR-03
  readThrowsCase(GET, 'listPins');

  // NFR-03
  readThrowsNonErrorCase(GET, 'listPlaces', 'Pins route failed:');
});
