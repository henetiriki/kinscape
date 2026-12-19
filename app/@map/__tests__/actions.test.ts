import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const jar = vi.hoisted(() => ({ get: vi.fn() }));
const adapters = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('@ks/server/adapters.mts', () => ({
  appAdapters: () => adapters.current,
}));

import type { PersonId, PinId, PlaceId } from '@ks/lib/domain/ids/types.ts';

import { consoleSpies } from '@ks/__tests__/console-spies';
import {
  createPinAction,
  lookUpAddressAction,
  savePlaceNamesAction,
  updatePinAction,
} from '@ks/app/@map/actions';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { personInputSchema } from '@ks/lib/domain/persons/schemas.mts';
import { mapPins } from '@ks/lib/domain/pins/map-pins.mts';
import { pinInputSchema } from '@ks/lib/domain/pins/schemas.mts';
import { checkRows } from '@ks/lib/domain/places/name-rows.mts';
import { placeInputSchema } from '@ks/lib/domain/places/schemas.mts';
import { memorySessions } from '@ks/server/auth/memory-sessions.mts';
import { startSession } from '@ks/server/auth/sessions.mts';
import { memoryStore } from '@ks/server/trees/memory-store.mts';
import { openTree } from '@ks/server/trees/repository.mts';

const PIN = '01900000-0000-7000-b000-0000000000d1';
const PIN_2 = '01900000-0000-7000-b000-0000000000d2';
const PIN_3 = '01900000-0000-7000-b000-0000000000d3';
const PERSON = '01900000-0000-7000-8000-0000000000a1';
const OTHER_PERSON = '01900000-0000-7000-8000-0000000000a2';
const PLACE = '01900000-0000-7000-a000-0000000000c1';
const PLACE_B = '01900000-0000-7000-a000-0000000000c2';
const NEW_PLACE = '01900000-0000-7000-a000-0000000000c3';
const point = {
  id: NEW_PLACE,
  kind: 'new',
  latitude: -33.93,
  longitude: 18.42,
};
const valid = {
  date: 'ABT 1850',
  eventType: 'residence',
  id: PIN,
  personId: PERSON,
  place: point,
};

const setup = async () => {
  const store = memoryStore();
  const sessions = memorySessions();
  const tokens: Record<string, string> = {};

  for (const subject of ['a', 'b']) {
    const added = await store.addAccount({
      issuer: 'test',
      subject,
      treeName: `Tree ${subject}`,
    });

    if (!added.ok) {
      throw new Error('setup failed');
    }

    tokens[subject] = await startSession(sessions, () => new Date(), {
      accountId: added.value.accountId,
      email: `${subject}@example.test`,
    });
  }

  adapters.current = { sessions, store };
  jar.get.mockReturnValue({ value: tokens.a });

  const tree = async (subject: 'a' | 'b') => {
    const opened = await openTree({ sessions, store }, tokens[subject]);

    if (!opened.ok) {
      throw new Error('open failed');
    }

    return opened.value;
  };
  const a = await tree('a');
  const b = await tree('b');

  for (const id of [PERSON, OTHER_PERSON]) {
    await a.persons.create(
      personInputSchema.parse({ givenNames: 'Ana', id, surname: 'Smit' })
    );
  }

  await b.persons.create(
    personInputSchema.parse({
      givenNames: 'Bea',
      id: '01900000-0000-7000-8000-0000000000b1',
      surname: 'Botha',
    })
  );
  await a.places.create(
    placeInputSchema.parse({ id: PLACE, latitude: -26.2, longitude: 28 })
  );
  await b.places.create(
    placeInputSchema.parse({ id: PLACE_B, latitude: -25.7, longitude: 28.2 })
  );

  return {
    a,
    b,
    signedOut: () => jar.get.mockReturnValue(undefined),
    tokens,
  };
};

beforeEach(() => {
  vi.clearAllMocks();
});

// PIN-01, PIN-02, PIN-04, NFR-10
describe('createPinAction', () => {
  it('saves a Place at the point and a Pin at that Place', async () => {
    const { a } = await setup();
    const saved = await createPinAction(valid);

    expect(saved.ok && saved.value.pin).toMatchObject({
      eventType: 'residence',
      id: PIN,
      placeId: NEW_PLACE,
    });
    expect(await a.pins.get(PIN as PinId)).toMatchObject({
      personId: PERSON,
      version: 1,
    });
    expect(await a.places.get(NEW_PLACE as PlaceId)).toMatchObject({
      latitude: -33.93,
      longitude: 18.42,
      precision: 'approximate',
    });
  });

  it('saves the precision on the new Place, and the sources and the notes on the Pin', async () => {
    const { a } = await setup();

    await createPinAction({
      ...valid,
      notes: 'Moved here after the war.',
      place: { ...valid.place, precision: 'farm' },
      sources: 'Deeds office, 1890',
    });

    expect(await a.places.get(NEW_PLACE as PlaceId)).toMatchObject({
      precision: 'farm',
    });
    expect((await a.pins.list())[0]).toMatchObject({
      notes: 'Moved here after the war.',
      sources: 'Deeds office, 1890',
    });
  });

  it('reads "ABT 1850" back as a Fuzzy date', async () => {
    const { a } = await setup();

    await createPinAction(valid);

    expect((await a.pins.list())[0].date).toMatchObject({
      date1: '1850',
      qualifier: 'ABT',
    });
  });

  it('adds a Pin to an existing Place and adds no Place', async () => {
    const { a } = await setup();

    await createPinAction({
      ...valid,
      place: { id: PLACE, kind: 'existing' },
    });
    await createPinAction({
      ...valid,
      id: PIN_2,
      personId: OTHER_PERSON,
      place: { id: PLACE, kind: 'existing' },
    });

    expect((await a.pins.list()).map(pin => pin.placeId)).toEqual([
      PLACE,
      PLACE,
    ]);
    expect(await a.places.list()).toHaveLength(1);
  });

  it.each([
    [
      'a latitude of 91',
      { ...point, latitude: 91 },
      { latitude: 'out-of-range' },
    ],
    [
      'a longitude of 181',
      { ...point, longitude: 181 },
      { longitude: 'out-of-range' },
    ],
    [
      'a longitude that is not a number',
      { ...point, longitude: 'east' },
      { longitude: 'not-a-number' },
    ],
    [
      'an unknown precision',
      { ...point, precision: 'planet' },
      { precision: 'unknown' },
    ],
  ])(
    'gives the field error for %s and saves nothing',
    async (_what, place, fields) => {
      const { a } = await setup();

      expect(await createPinAction({ ...valid, place })).toEqual({
        error: { fields },
        ok: false,
      });
      expect(await a.pins.list()).toEqual([]);
      expect(await a.places.list()).toHaveLength(1);
    }
  );

  it.each([
    ['a date that does not read', { date: 'SOMETIME' }, { date: 'syntax' }],
    [
      'an unknown event type',
      { eventType: 'wedding' },
      { eventType: 'unknown' },
    ],
    [
      'no Person, event type, date or Place',
      {
        date: '',
        eventType: undefined,
        personId: undefined,
        place: undefined,
      },
      {
        date: 'required',
        eventType: 'required',
        personId: 'required',
        place: 'required',
      },
    ],
    [
      'an address of 501',
      { address: 'x'.repeat(501) },
      { address: 'too-long' },
    ],
    [
      'sources of 10,001',
      { sources: 'x'.repeat(10_001) },
      { sources: 'too-long' },
    ],
    ['notes of 10,001', { notes: 'x'.repeat(10_001) }, { notes: 'too-long' }],
  ])(
    'gives the field error for %s and saves nothing',
    async (_what, over, fields) => {
      const { a } = await setup();

      expect(await createPinAction({ ...valid, ...over })).toEqual({
        error: { fields },
        ok: false,
      });
      expect(await a.pins.list()).toEqual([]);
      expect(await a.places.get(NEW_PLACE as PlaceId)).toBeUndefined();
    }
  );

  it('gives invalid for input the form stops, and saves nothing', async () => {
    const { a } = await setup();

    expect(await createPinAction({ ...valid, id: 'nope' })).toEqual({
      error: 'invalid',
      ok: false,
    });
    expect(await createPinAction({ ...valid, treeId: PIN })).toEqual({
      error: 'invalid',
      ok: false,
    });
    expect(await a.pins.list()).toEqual([]);
  });

  // NFR-10
  it.each([
    ['a Person', { personId: '01900000-0000-7000-8000-0000000000b1' }],
    ['an existing Place', { place: { id: PLACE_B, kind: 'existing' } }],
  ])(
    'gives not-found for %s of another Tree and saves nothing',
    async (_what, over) => {
      const { a, b } = await setup();

      expect(await createPinAction({ ...valid, ...over })).toEqual({
        error: 'not-found',
        ok: false,
      });
      expect(await a.pins.list()).toEqual([]);
      expect(await b.pins.list()).toEqual([]);
      expect(await a.places.get(NEW_PLACE as PlaceId)).toBeUndefined();
    }
  );

  it('saves no Place when the Pin of a new point fails', async () => {
    const { a } = await setup();

    await createPinAction({
      ...valid,
      personId: '01900000-0000-7000-8000-0000000000b1',
    });

    expect(await a.places.list()).toHaveLength(1);
  });

  it('saves one Pin and one Place for the same ids twice', async () => {
    const { a } = await setup();
    const first = await createPinAction(valid);
    const again = await createPinAction(valid);

    expect(again).toEqual(first);
    expect(await a.pins.list()).toHaveLength(1);
    expect(await a.places.list()).toHaveLength(2);
  });

  it('gives not-found and saves nothing when signed out', async () => {
    const { a, signedOut } = await setup();

    signedOut();

    expect(await createPinAction(valid)).toEqual({
      error: 'not-found',
      ok: false,
    });
    expect(await a.pins.list()).toEqual([]);
  });

  it('answers the entry that /data/pins sends, with the keys of MapPin only', async () => {
    const { a } = await setup();
    const saved = await createPinAction(valid);
    const [listed] = mapPins(await a.pins.list(), await a.places.list());

    expect(saved.ok && saved.value.pin).toEqual(listed);
    expect(Object.keys((saved.ok && saved.value.pin) || {}).sort()).toEqual(
      Object.keys(listed!).sort()
    );
    expect(saved.ok && saved.value.pin).not.toHaveProperty('notes');
    expect(saved.ok && saved.value.pin!.personId).toBe(PERSON);
  });

  // PIN-05
  it('answers the chain over the span of the Pin', async () => {
    await setup();

    const saved = await createPinAction({
      ...valid,
      date: '1950',
      place: { ...point, latitude: -26.2041, longitude: 28.0473 },
    });

    expect(saved.ok && saved.value.chain).toEqual([
      {
        rows: [{ name: 'Transvaal', polity: 'transvaal' }],
        validFrom: toDay('1950-01-01'),
        validTo: toDay('1951-01-01'),
      },
    ]);
    expect(saved.ok && saved.value.pin!.span).toEqual({
      validFrom: toDay('1950-01-01'),
      validTo: toDay('1951-01-01'),
    });
  });

  // PIN-05: the date of the Pin is before the birth, so the span is empty and the chain uses the date.
  it('answers the chain over the date of a Pin that its Person was not born for', async () => {
    const { a } = await setup();
    const person = await a.persons.get(PERSON as PersonId);

    await a.persons.update(
      personInputSchema.parse({
        birth: '1960',
        givenNames: 'Ana',
        id: PERSON,
        surname: 'Smit',
      }),
      person!.version
    );

    const saved = await createPinAction({
      ...valid,
      date: '1950',
      place: { ...point, latitude: -26.2041, longitude: 28.0473 },
    });

    expect(saved.ok && saved.value.chain).toEqual([
      {
        rows: [{ name: 'Transvaal', polity: 'transvaal' }],
        validFrom: toDay('1950-01-01'),
        validTo: toDay('1951-01-01'),
      },
    ]);
  });

  it('clips the span by the birth and the death of the Person', async () => {
    const { a } = await setup();
    const person = await a.persons.get(PERSON as PersonId);

    await a.persons.update(
      personInputSchema.parse({
        birth: '1845',
        death: '1848',
        givenNames: 'Ana',
        id: PERSON,
        surname: 'Smit',
      }),
      person!.version
    );

    const saved = await createPinAction({
      ...valid,
      date: 'FROM 1840 TO 1855',
    });

    expect(saved.ok && saved.value.pin!.span).toEqual({
      validFrom: toDay('1845-01-01'),
      validTo: toDay('1849-01-01'),
    });
  });

  it('gives not-found when the store answers no Place', async () => {
    await setup();

    const held = adapters.current as { store: object };

    adapters.current = {
      ...held,
      store: { ...held.store, findPlace: async () => undefined },
    };

    expect(await createPinAction(valid)).toEqual({
      error: 'not-found',
      ok: false,
    });
  });

  it.each([
    ['a Pin with a Place', valid],
    ['a Pin with no Place', { ...valid, place: { kind: 'none' } }],
  ])(
    'gives not-found when the store answers no Person for %s',
    async (_w, input) => {
      await setup();

      const held = adapters.current as { store: object };

      adapters.current = {
        ...held,
        store: { ...held.store, findPerson: async () => undefined },
      };

      expect(await createPinAction(input)).toEqual({
        error: 'not-found',
        ok: false,
      });
    }
  );

  // PIN-10
  it('saves a Pin with no Place, and answers no MapPin and an empty chain', async () => {
    const { a } = await setup();
    const saved = await createPinAction({ ...valid, place: { kind: 'none' } });

    expect(saved).toEqual({ ok: true, value: { chain: [] } });
    expect(await a.pins.get(PIN as PinId)).not.toHaveProperty('placeId');
    expect(await a.places.list()).toHaveLength(1);
  });

  it.each([
    [
      'a Person of another Tree',
      { personId: '01900000-0000-7000-8000-0000000000b1' },
      'not-found',
    ],
    [
      'a Place name',
      { place: { kind: 'none', name: 'Rietfontein' } },
      'invalid',
    ],
  ])(
    'gives the error for a Pin with no Place and %s',
    async (_w, over: Record<string, unknown>, error) => {
      await setup();

      expect(
        await createPinAction({ ...valid, place: { kind: 'none' }, ...over })
      ).toEqual({ error, ok: false });
    }
  );

  it('returns a Pin that the day query finds inside its date', async () => {
    const { a } = await setup();

    await createPinAction({ ...valid, date: 'FROM 1840 TO 1855' });

    expect(await a.pins.listOn(toDay('1850-06-01'))).toHaveLength(1);
    expect(await a.pins.listOn(toDay('1860-06-01'))).toHaveLength(0);
  });
});

const fields = {
  date: valid.date,
  eventType: valid.eventType,
  id: PIN,
  personId: PERSON,
};
const stays = { ...fields, place: { kind: 'stays' }, version: 1 };
const moves = { ...fields, place: point, version: 1 };
const FOREIGN_PERSON = '01900000-0000-7000-8000-0000000000b1';

/** A Pin of Person 1 at the existing Place, saved at version 1. */
const savePin = async (
  a: Awaited<ReturnType<typeof setup>>['a'],
  id = PIN,
  personId = PERSON
) => {
  await a.pins.create({
    ...pinInputSchema.parse({
      date: '1850',
      eventType: 'birth',
      id,
      personId,
      placeId: PLACE,
    }),
  });
};

// PIN-02, PIN-04, NFR-10
describe('updatePinAction', () => {
  it('reads a changed date back: in at 1842, out at 1850', async () => {
    const { a } = await setup();

    await savePin(a);

    const saved = await updatePinAction({
      ...stays,
      date: 'FROM 1840 TO 1845',
    });

    expect(saved.ok).toBe(true);
    expect((await a.pins.get(PIN as PinId))?.version).toBe(2);
    expect(await a.pins.listOn(toDay('1842-06-01'))).toHaveLength(1);
    expect(await a.pins.listOn(toDay('1850-06-01'))).toHaveLength(0);
  });

  it('holds a new Person of the Tree', async () => {
    const { a } = await setup();

    await savePin(a);
    await updatePinAction({ ...stays, personId: OTHER_PERSON });

    expect((await a.pins.get(PIN as PinId))?.personId).toBe(OTHER_PERSON);
  });

  it('keeps the Place and its precision for "stays"', async () => {
    const { a } = await setup();
    const before = await a.places.get(PLACE as PlaceId);

    await savePin(a);

    const saved = await updatePinAction(stays);

    expect(saved.ok && saved.value.pin!.placeId).toBe(PLACE);
    expect(saved.ok && saved.value.pin).toMatchObject({ latitude: -26.2 });
    expect(await a.places.get(PLACE as PlaceId)).toEqual(before);
    expect(await a.places.list()).toHaveLength(1);
  });

  // PIN-10
  it('removes the Place of a Pin for "none" and keeps the Place in the Tree', async () => {
    const { a } = await setup();
    const before = await a.places.get(PLACE as PlaceId);

    await savePin(a);

    const saved = await updatePinAction({ ...stays, place: { kind: 'none' } });

    expect(saved).toEqual({ ok: true, value: { chain: [] } });
    expect(await a.pins.get(PIN as PinId)).not.toHaveProperty('placeId');
    expect((await a.pins.get(PIN as PinId))?.version).toBe(2);
    expect(before).toMatchObject({ id: PLACE });
    expect(await a.places.get(PLACE as PlaceId)).toEqual(before);
  });

  it('gives a Place to a Pin with none for a new point', async () => {
    const { a } = await setup();

    await savePin(a);
    await updatePinAction({ ...stays, place: { kind: 'none' } });

    const saved = await updatePinAction({ ...moves, version: 2 });

    expect(saved).toMatchObject({
      ok: true,
      value: {
        chain: [
          {
            rows: [],
            validFrom: toDay('1848-01-01'),
            validTo: toDay('1853-01-01'),
          },
        ],
        pin: { latitude: -33.93, longitude: 18.42, placeId: NEW_PLACE },
      },
    });
    expect((await a.pins.get(PIN as PinId))?.placeId).toBe(NEW_PLACE);
  });

  it('keeps no Place for "stays" on a Pin with none', async () => {
    const { a } = await setup();

    await savePin(a);
    await updatePinAction({ ...stays, place: { kind: 'none' } });

    const saved = await updatePinAction({ ...stays, version: 2 });

    expect(saved).toEqual({ ok: true, value: { chain: [] } });
    expect(await a.pins.get(PIN as PinId)).not.toHaveProperty('placeId');
    expect((await a.pins.get(PIN as PinId))?.version).toBe(3);
  });

  it('gives invalid for "stays" with a name on a Pin with none, and saves nothing', async () => {
    const { a } = await setup();

    await savePin(a);
    await updatePinAction({ ...stays, place: { kind: 'none' } });

    expect(
      await updatePinAction({
        ...stays,
        place: { kind: 'stays', name: 'Rietfontein' },
        version: 2,
      })
    ).toEqual({ error: 'invalid', ok: false });
    expect((await a.pins.get(PIN as PinId))?.version).toBe(2);
  });

  it('gives invalid for "none" with a name', async () => {
    const { a } = await setup();

    await savePin(a);

    expect(
      await updatePinAction({
        ...stays,
        place: { kind: 'none', name: 'Rietfontein' },
      })
    ).toEqual({ error: 'invalid', ok: false });
    expect((await a.pins.get(PIN as PinId))?.placeId).toBe(PLACE);
  });

  it('gives not-found for a Pin with no Place of another Tree', async () => {
    const { a, tokens } = await setup();

    await a.pins.create(
      pinInputSchema.parse({
        date: '1850',
        eventType: 'birth',
        id: PIN,
        personId: PERSON,
      })
    );
    jar.get.mockReturnValue({ value: tokens.b });

    for (const place of [{ kind: 'none' }, { kind: 'stays' }]) {
      expect(await updatePinAction({ ...stays, place })).toEqual({
        error: 'not-found',
        ok: false,
      });
    }

    expect((await a.pins.get(PIN as PinId))?.version).toBe(1);
  });

  it('moves one of three Pins to a new Place and keeps the old Place with two', async () => {
    const { a } = await setup();

    await savePin(a);
    await savePin(a, PIN_2, OTHER_PERSON);
    await savePin(a, PIN_3);

    const saved = await updatePinAction(moves);

    expect(saved.ok && saved.value.pin!.placeId).toBe(NEW_PLACE);
    expect(await a.places.get(NEW_PLACE as PlaceId)).toMatchObject({
      latitude: -33.93,
    });
    expect((await a.pins.list()).map(pin => pin.placeId).sort()).toEqual(
      [PLACE, PLACE, NEW_PLACE].sort()
    );
  });

  // M3.3.12 D9
  it('moves a Pin to an existing Place and saves no Place', async () => {
    const { a } = await setup();

    await a.places.create(
      placeInputSchema.parse({ id: NEW_PLACE, latitude: -1, longitude: 2 })
    );
    await savePin(a);

    const saved = await updatePinAction({
      ...fields,
      place: { id: NEW_PLACE, kind: 'existing' },
      version: 1,
    });

    expect(saved.ok && saved.value.pin!.placeId).toBe(NEW_PLACE);
    expect((await a.pins.get(PIN as PinId))?.placeId).toBe(NEW_PLACE);
    expect(await a.places.list()).toHaveLength(2);
  });

  it('gives not-found for an existing Place of another Tree', async () => {
    const { a } = await setup();

    await savePin(a);

    expect(
      await updatePinAction({
        ...fields,
        place: { id: PLACE_B, kind: 'existing' },
        version: 1,
      })
    ).toEqual({ error: 'not-found', ok: false });
    expect((await a.pins.get(PIN as PinId))?.placeId).toBe(PLACE);
  });

  it('saves no Place when a new-point update fails', async () => {
    const { a } = await setup();

    await savePin(a);

    expect(
      await updatePinAction({ ...moves, personId: FOREIGN_PERSON })
    ).toEqual({ error: 'not-found', ok: false });
    expect(await a.places.get(NEW_PLACE as PlaceId)).toBeUndefined();
  });

  it('gives conflict for a stale version and saves no Place', async () => {
    const { a } = await setup();

    await savePin(a);

    expect(await updatePinAction({ ...moves, version: 2 })).toEqual({
      error: 'conflict',
      ok: false,
    });
    expect(await updatePinAction({ ...stays, version: 2 })).toEqual({
      error: 'conflict',
      ok: false,
    });
    expect(await a.places.get(NEW_PLACE as PlaceId)).toBeUndefined();
  });

  it('gives conflict for a repeat of a saved update and saves no second Place', async () => {
    const { a } = await setup();

    await savePin(a);

    expect((await updatePinAction(moves)).ok).toBe(true);
    expect(await updatePinAction(moves)).toEqual({
      error: 'conflict',
      ok: false,
    });
    expect(await a.places.list()).toHaveLength(2);
  });

  it.each([
    [
      'a latitude of 91',
      { place: { ...point, latitude: 91 } },
      { latitude: 'out-of-range' },
    ],
    [
      'a longitude of 181',
      { place: { ...point, longitude: 181 } },
      { longitude: 'out-of-range' },
    ],
    [
      'a longitude that is not a number',
      { place: { ...point, longitude: 'east' } },
      { longitude: 'not-a-number' },
    ],
    [
      'an unknown precision',
      { place: { ...point, precision: 'planet' } },
      { precision: 'unknown' },
    ],
    ['a date that does not read', { date: 'SOMETIME' }, { date: 'syntax' }],
    [
      'an unknown event type',
      { eventType: 'wedding' },
      { eventType: 'unknown' },
    ],
    [
      'no Person, event type or date',
      { date: '', eventType: undefined, personId: undefined },
      { date: 'required', eventType: 'required', personId: 'required' },
    ],
    [
      'an address of 501',
      { address: 'x'.repeat(501) },
      { address: 'too-long' },
    ],
    [
      'sources of 10,001',
      { sources: 'x'.repeat(10_001) },
      { sources: 'too-long' },
    ],
    ['notes of 10,001', { notes: 'x'.repeat(10_001) }, { notes: 'too-long' }],
  ])('gives the field error for %s and saves nothing', async (_w, over, f) => {
    const { a } = await setup();

    await savePin(a);

    expect(await updatePinAction({ ...moves, ...over })).toEqual({
      error: { fields: f },
      ok: false,
    });
    expect((await a.pins.get(PIN as PinId))?.version).toBe(1);
    expect(await a.places.get(NEW_PLACE as PlaceId)).toBeUndefined();
  });

  it('gives invalid for a bad version and an unknown key', async () => {
    const { a } = await setup();

    await savePin(a);

    for (const over of [{ version: 0 }, { treeId: PIN }]) {
      expect(await updatePinAction({ ...stays, ...over })).toEqual({
        error: 'invalid',
        ok: false,
      });
    }

    expect((await a.pins.get(PIN as PinId))?.version).toBe(1);
  });

  // NFR-10
  it('gives not-found for a Person of another Tree or a missing Pin', async () => {
    const { a } = await setup();

    await savePin(a);

    expect(
      await updatePinAction({ ...stays, personId: FOREIGN_PERSON })
    ).toEqual({ error: 'not-found', ok: false });
    expect(await updatePinAction({ ...stays, id: PIN_2 })).toEqual({
      error: 'not-found',
      ok: false,
    });
    expect((await a.pins.get(PIN as PinId))?.version).toBe(1);
  });

  it('gives not-found for a Pin of another Tree and changes nothing there', async () => {
    const { a, b, tokens } = await setup();

    await savePin(a);
    jar.get.mockReturnValue({ value: tokens.b });

    expect(await updatePinAction(stays)).toEqual({
      error: 'not-found',
      ok: false,
    });
    expect(await updatePinAction(moves)).toEqual({
      error: 'not-found',
      ok: false,
    });
    expect((await a.pins.get(PIN as PinId))?.version).toBe(1);
    expect(await b.places.get(NEW_PLACE as PlaceId)).toBeUndefined();
  });

  it('saves a new Place in the own Tree for the id of another Tree’s Place', async () => {
    const { a, b } = await setup();
    const before = await b.places.get(PLACE_B as PlaceId);

    await savePin(a);

    const saved = await updatePinAction({
      ...moves,
      place: { ...point, id: PLACE_B },
    });

    expect(saved.ok && saved.value.pin!.placeId).toBe(PLACE_B);
    expect(await a.places.get(PLACE_B as PlaceId)).toMatchObject({
      latitude: -33.93,
    });
    expect(await b.places.get(PLACE_B as PlaceId)).toEqual(before);
  });

  it('gives not-found and saves nothing when signed out', async () => {
    const { a, signedOut } = await setup();

    await savePin(a);
    signedOut();

    expect(await updatePinAction(moves)).toEqual({
      error: 'not-found',
      ok: false,
    });
    expect((await a.pins.get(PIN as PinId))?.version).toBe(1);
  });
});

const RIETFONTEIN = { name: 'Rietfontein' };

// EXP-04, M3.3.15
describe('savePlaceNamesAction', () => {
  const input = (names: unknown[], placeId = PLACE) => ({
    input: { names, placeId },
    version: 1,
  });

  it('replaces the names of a Place and answers its new version', async () => {
    const { a } = await setup();
    const saved = await savePlaceNamesAction(
      input([{ from: '1820', name: 'Port Elizabeth', to: '2021' }])
    );

    expect(saved.ok && saved.value.version).toBe(2);
    expect((await a.places.listNames())[0]).toMatchObject({
      names: [{ name: 'Port Elizabeth' }],
      placeId: PLACE,
      version: 2,
    });
  });

  // The dialog sends what `checkRows` builds. A dated name once failed here, because it sent parsed dates.
  it('saves the request that the dialog builds for a dated name', async () => {
    const { a } = await setup();
    const checked = checkRows(
      [
        { from: '1820', name: ' Port Elizabeth ', to: '2021' },
        { from: '2021', name: 'Gqeberha', to: '' },
      ],
      PLACE as PlaceId
    );
    const saved = await savePlaceNamesAction({
      input: checked.ok && checked.value,
      version: 1,
    });

    expect(saved.ok).toBe(true);
    expect(
      (await a.places.listNames())[0].names.map(name => [
        name.name,
        name.from?.date1,
        name.to?.date1,
      ])
    ).toEqual([
      ['Port Elizabeth', '1820', '2021'],
      ['Gqeberha', '2021', undefined],
    ]);
  });

  it('removes each name for no names', async () => {
    const { a } = await setup();

    await savePlaceNamesAction(input([{ name: 'A' }]));

    expect((await savePlaceNamesAction({ ...input([]), version: 2 })).ok).toBe(
      true
    );
    expect(await a.places.listNames()).toEqual([]);
  });

  it('gives conflict for an old version and saves nothing', async () => {
    const { a } = await setup();

    await savePlaceNamesAction(input([{ name: 'A' }]));

    expect(await savePlaceNamesAction(input([{ name: 'B' }]))).toEqual({
      error: 'conflict',
      ok: false,
    });
    expect((await a.places.listNames())[0].names).toEqual([{ name: 'A' }]);
  });

  it('gives not-found for a Place of another Tree', async () => {
    const { b } = await setup();

    expect(await savePlaceNamesAction(input([{ name: 'A' }], PLACE_B))).toEqual(
      { error: 'not-found', ok: false }
    );
    expect(await b.places.listNames()).toEqual([]);
  });

  it.each([
    ['an empty name', input([{ name: ' ' }])],
    ['a version of 0', { ...input([]), version: 0 }],
    ['an unknown key', { ...input([]), treeId: PIN }],
    ['no input', {}],
  ])('gives invalid for %s', async (_what, raw) => {
    const { a } = await setup();

    expect(await savePlaceNamesAction(raw)).toEqual({
      error: 'invalid',
      ok: false,
    });
    expect(await a.places.listNames()).toEqual([]);
  });

  it('gives not-found when signed out', async () => {
    const { signedOut } = await setup();

    signedOut();

    expect(await savePlaceNamesAction(input([{ name: 'A' }]))).toEqual({
      error: 'not-found',
      ok: false,
    });
  });
});

// PIN-01
describe('lookUpAddressAction', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const withLookup = async (find: ReturnType<typeof vi.fn>) => {
    const made = await setup();

    adapters.current = { ...(adapters.current as object), lookup: { find } };

    return made;
  };

  it('gives the suggestions of the fake for "Example Farm", with the address trimmed', async () => {
    const { fakeLookup } = await import('@ks/server/lookup/fake-lookup.mts');
    const find = vi.fn(fakeLookup().find);

    await withLookup(find);

    const found = await lookUpAddressAction({ address: '  Example Farm ' });

    expect(find).toHaveBeenCalledWith('Example Farm');
    expect(found.ok && found.value.map(item => item.name)).toEqual([
      'Example Farm',
    ]);
  });

  it('gives unavailable as the adapter does', async () => {
    await withLookup(vi.fn(async () => ({ error: 'unavailable', ok: false })));

    expect(await lookUpAddressAction({ address: 'x' })).toEqual({
      error: 'unavailable',
      ok: false,
    });
  });

  it('refuses a signed-out call and calls no adapter', async () => {
    const find = vi.fn();
    const { signedOut } = await withLookup(find);

    signedOut();

    expect(await lookUpAddressAction({ address: 'x' })).toEqual({
      error: 'not-found',
      ok: false,
    });
    expect(find).not.toHaveBeenCalled();
  });

  it.each([
    ['an empty address', { address: '' }],
    ['a blank address', { address: '   ' }],
    ['an address of 501', { address: 'x'.repeat(501) }],
    ['an address with a NUL character', { address: 'a\0b' }],
    ['an unknown key', { address: 'x', treeId: PIN }],
    ['no address', {}],
  ])('gives invalid for %s and calls no adapter', async (_what, raw) => {
    const find = vi.fn();

    await withLookup(find);

    expect(await lookUpAddressAction(raw)).toEqual({
      error: 'invalid',
      ok: false,
    });
    expect(find).not.toHaveBeenCalled();
  });

  it('accepts an address of 500', async () => {
    const find = vi.fn(async () => ({ ok: true, value: [] }));

    await withLookup(find);

    expect((await lookUpAddressAction({ address: 'x'.repeat(500) })).ok).toBe(
      true
    );
  });

  it('puts the address in no log or error when Photon fails', async () => {
    const { photonLookup } = await import('@ks/server/lookup/photon.mts');
    const spies = consoleSpies();
    const failing = photonLookup({
      fetch: async () => {
        throw new Error('connect failed');
      },
    });

    await withLookup(vi.fn(failing.find));

    const result = await lookUpAddressAction({ address: 'secret farm' });

    expect(result).toEqual({ error: 'unavailable', ok: false });

    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });
});

// EXP-04, PIN-01: M3.3.13
describe('the name of a Place', () => {
  it('names a new Place with the name of the form', async () => {
    const { a } = await setup();
    const saved = await createPinAction({
      ...valid,
      place: { ...point, name: ' Rietfontein ' },
    });

    expect(saved.ok).toBe(true);
    expect(await a.places.listNames()).toEqual([
      { names: [RIETFONTEIN], placeId: NEW_PLACE, version: 1 },
    ]);
  });

  it('gives a new Place no name for no name', async () => {
    const { a } = await setup();

    await createPinAction(valid);

    expect(await a.places.listNames()).toEqual([]);
  });

  it('names an existing Place with no names, and gives conflict for a named one', async () => {
    const { a } = await setup();
    const existing = { id: PLACE, kind: 'existing', name: 'Rietfontein' };

    expect((await createPinAction({ ...valid, place: existing })).ok).toBe(
      true
    );
    expect(await a.places.listNames()).toEqual([
      { names: [RIETFONTEIN], placeId: PLACE, version: 2 },
    ]);
    expect(
      await createPinAction({
        ...valid,
        id: PIN_2,
        place: { ...existing, name: 'Other' },
      })
    ).toEqual({ error: 'conflict', ok: false });
    expect(await a.pins.get(PIN_2 as PinId)).toBeUndefined();
  });

  it('gives a field error for a name of 201 characters, and saves nothing', async () => {
    const { a } = await setup();

    expect(
      await createPinAction({
        ...valid,
        place: { ...point, name: 'x'.repeat(201) },
      })
    ).toEqual({ error: { fields: { name: 'too-long' } }, ok: false });
    expect(await a.pins.list()).toEqual([]);
    expect(await a.places.get(NEW_PLACE as PlaceId)).toBeUndefined();
  });

  it('names the Place that the stored Pin holds when the point stays', async () => {
    const { a } = await setup();

    await savePin(a);

    const saved = await updatePinAction({
      ...fields,
      place: { kind: 'stays', name: 'Rietfontein' },
      version: 1,
    });

    expect(saved.ok).toBe(true);
    expect(await a.places.listNames()).toEqual([
      { names: [RIETFONTEIN], placeId: PLACE, version: 2 },
    ]);
  });

  it('names a Place that the Pin moves to, new or existing', async () => {
    const { a } = await setup();

    await savePin(a);
    await updatePinAction({
      ...fields,
      place: { ...point, name: 'Rietfontein' },
      version: 1,
    });
    await a.places.create(
      placeInputSchema.parse({ id: PLACE_B, latitude: -1, longitude: 2 })
    );
    await updatePinAction({
      ...fields,
      place: { id: PLACE_B, kind: 'existing', name: 'Welgemoed' },
      version: 2,
    });

    expect(await a.places.listNames()).toEqual([
      { names: [{ name: 'Welgemoed' }], placeId: PLACE_B, version: 2 },
      { names: [RIETFONTEIN], placeId: NEW_PLACE, version: 1 },
    ]);
  });

  it('gives conflict for a "stays" name on a named Place', async () => {
    const { a } = await setup();

    await savePin(a);
    await updatePinAction({
      ...fields,
      place: { kind: 'stays', name: 'Rietfontein' },
      version: 1,
    });

    expect(
      await updatePinAction({
        ...fields,
        place: { kind: 'stays', name: 'Other' },
        version: 2,
      })
    ).toEqual({ error: 'conflict', ok: false });
    expect((await a.pins.get(PIN as PinId))?.version).toBe(2);
  });

  it('gives not-found for a name on a Pin that is not saved', async () => {
    const { a } = await setup();

    expect(
      await updatePinAction({
        ...fields,
        place: { kind: 'stays', name: 'Rietfontein' },
        version: 1,
      })
    ).toEqual({ error: 'not-found', ok: false });
    expect(await a.places.listNames()).toEqual([]);
  });
});
