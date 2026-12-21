import { describe, expect, it } from 'vitest';

import { checkPin, checkPinUpdate } from '@ks/lib/domain/pins/form.mts';

const PIN = '00000000-0000-4000-8000-0000000000a1';
const PERSON = '00000000-0000-4000-8000-0000000000b1';
const PLACE = '00000000-0000-4000-8000-0000000000c1';
const point = { id: PLACE, kind: 'new', latitude: -33.93, longitude: 18.42 };
const valid = {
  date: 'ABT 1850',
  eventType: 'residence',
  id: PIN,
  personId: PERSON,
  place: point,
};

const withPlace = (over: Record<string, unknown>) => ({
  ...valid,
  place: { ...point, ...over },
});
const failed = (fields: Record<string, string>) => ({
  error: { fields },
  ok: false,
});

// What an update gives for the Place: a new Place, a Place id on the Pin, and the version.
const placeChangeOf = (result: ReturnType<typeof checkPinUpdate>) =>
  result.ok && {
    newPlace: result.value.place,
    placeIdOnPin: 'placeId' in result.value.pin,
    version: result.value.version,
  };
const NO_NEW_PLACE = { newPlace: undefined, placeIdOnPin: false, version: 3 };

// The name is trimmed and sits on neither the Pin nor the new Place.
const expectNameTrimmed = (
  result: ReturnType<typeof checkPin> | ReturnType<typeof checkPinUpdate>
) => {
  expect(result.ok && result.value.name).toBe('Rietfontein');
  expect(result.ok && 'name' in result.value.pin).toBe(false);
  expect(
    result.ok && result.value.place && 'name' in result.value.place
  ).not.toBe(true);
};

// PIN-01, PIN-02, PIN-04
describe('checkPin', () => {
  it('returns the Pin and the new Place for a new point', () => {
    const result = checkPin({ ...valid, address: ' Kloof Street ' });

    expect(result).toMatchObject({
      ok: true,
      value: {
        pin: {
          address: 'Kloof Street',
          eventType: 'residence',
          id: PIN,
          personId: PERSON,
          placeId: PLACE,
        },
        place: {
          id: PLACE,
          latitude: -33.93,
          longitude: 18.42,
          precision: 'approximate',
        },
      },
    });
    expect(result.ok && result.value.pin.date.qualifier).toBe('ABT');
    expect(result.ok && 'kind' in result.value.place!).toBe(false);
  });

  it('keeps the precision of a new point', () => {
    const result = checkPin(withPlace({ precision: 'farm' }));

    expect(result.ok && result.value.place?.precision).toBe('farm');
  });

  it('returns no Place for an existing Place', () => {
    const result = checkPin({
      ...valid,
      place: { id: PLACE, kind: 'existing' },
    });

    expect(result).toMatchObject({
      ok: true,
      value: { pin: { placeId: PLACE } },
    });
    expect(result.ok && result.value.place).toBeUndefined();
  });

  // PIN-10
  it('returns a Pin with no Place id and no new Place for "none"', () => {
    const result = checkPin({ ...valid, place: { kind: 'none' } });

    expect(result.ok && 'placeId' in result.value.pin).toBe(false);
    expect(result.ok && result.value.place).toBeUndefined();
    expect(result.ok && 'name' in result.value).toBe(false);
  });

  it.each([
    ['"none" with a name', { kind: 'none', name: 'Rietfontein' }],
    ['"none" with an id', { id: PLACE, kind: 'none' }],
  ])('gives invalid for %s', (_what, place) => {
    expect(checkPin({ ...valid, place })).toEqual({
      error: 'invalid',
      ok: false,
    });
  });

  it.each([
    ['a missing Person', { ...valid, personId: undefined }, 'personId'],
    ['a blank Person', { ...valid, personId: ' ' }, 'personId'],
    ['a missing event type', { ...valid, eventType: undefined }, 'eventType'],
    ['a blank event type', { ...valid, eventType: '' }, 'eventType'],
    ['a missing date', { ...valid, date: undefined }, 'date'],
    ['a blank date', { ...valid, date: '  ' }, 'date'],
    ['a missing Place', { ...valid, place: undefined }, 'place'],
    ['a blank Place', { ...valid, place: '' }, 'place'],
    ['a missing latitude', withPlace({ latitude: undefined }), 'latitude'],
    ['a blank latitude', withPlace({ latitude: '' }), 'latitude'],
    ['a missing longitude', withPlace({ longitude: null }), 'longitude'],
  ])('gives required for %s', (_what, input, field) => {
    expect(checkPin(input)).toEqual(failed({ [field]: 'required' }));
  });

  it.each([
    ['an event type outside the list', { ...valid, eventType: 'wedding' }],
  ])('gives unknown for %s', (_what, input) => {
    expect(checkPin(input)).toEqual(failed({ eventType: 'unknown' }));
  });

  it('gives unknown for a precision outside the list', () => {
    expect(checkPin(withPlace({ precision: 'planet' }))).toEqual(
      failed({ precision: 'unknown' })
    );
  });

  it.each([
    ['31 FEB 1850', 'no-such-day'],
    ['BET 1860 AND 1850', 'reversed'],
    ['SOMETIME', 'syntax'],
    ['ABT 999', 'year'],
  ])('gives the date error for %s', (date, kind) => {
    expect(checkPin({ ...valid, date })).toEqual(failed({ date: kind }));
  });

  it.each([
    ['latitude', 91],
    ['latitude', -90.1],
    ['longitude', 181],
    ['longitude', -180.5],
  ])('gives out-of-range for a %s of %s', (field, value) => {
    expect(checkPin(withPlace({ [field]: value }))).toEqual(
      failed({ [field]: 'out-of-range' })
    );
  });

  it.each([
    ['latitude', 'north'],
    ['latitude', Number.NaN],
    ['longitude', '18.42'],
    ['longitude', true],
  ])('gives not-a-number for a %s of %s', (field, value) => {
    expect(checkPin(withPlace({ [field]: value }))).toEqual(
      failed({ [field]: 'not-a-number' })
    );
  });

  it('accepts the limits of latitude and longitude', () => {
    expect(checkPin(withPlace({ latitude: -90, longitude: 180 })).ok).toBe(
      true
    );
  });

  it.each([
    ['address', 501],
    ['sources', 10_001],
    ['notes', 10_001],
  ])('gives too-long for %s of %s characters', (field, length) => {
    expect(checkPin({ ...valid, [field]: 'x'.repeat(length) })).toEqual(
      failed({ [field]: 'too-long' })
    );
  });

  // EXP-04: M3.3.13 D5
  it.each([
    ['a new point', point],
    ['an existing Place', { id: PLACE, kind: 'existing' }],
  ])('returns the trimmed name of %s', (_what, place) => {
    const result = checkPin({
      ...valid,
      place: { ...place, name: ' Rietfontein ' },
    });

    expectNameTrimmed(result);
  });

  it('returns no name when the client sends none', () => {
    const result = checkPin(valid);

    expect(result.ok && 'name' in result.value).toBe(false);
  });

  it('gives too-long for a name of 201 characters, and accepts 200', () => {
    expect(checkPin(withPlace({ name: 'x'.repeat(201) }))).toEqual(
      failed({ name: 'too-long' })
    );
    expect(checkPin(withPlace({ name: 'x'.repeat(200) })).ok).toBe(true);
  });

  it.each([
    ['an empty name', withPlace({ name: '' })],
    ['a NUL in the name', withPlace({ name: 'a\0b' })],
  ])('gives invalid for %s', (_what, input) => {
    expect(checkPin(input)).toEqual({ error: 'invalid', ok: false });
  });

  it('gives every field error at once', () => {
    expect(
      checkPin({
        address: 'x'.repeat(501),
        date: 'SOMETIME',
        eventType: 'wedding',
        id: PIN,
        personId: '',
        place: { ...point, latitude: 91, longitude: 'east', precision: 'x' },
      })
    ).toEqual(
      failed({
        address: 'too-long',
        date: 'syntax',
        eventType: 'unknown',
        latitude: 'out-of-range',
        longitude: 'not-a-number',
        personId: 'required',
        precision: 'unknown',
      })
    );
  });

  // Plan D2: an input that the form already stops gives invalid for the whole input.
  it.each([
    ['a bad Pin id', { ...valid, id: 'nope' }],
    ['a bad Person id', { ...valid, personId: 'nope' }],
    ['a bad Place id', withPlace({ id: 'nope' })],
    ['an unknown key', { ...valid, treeId: PIN }],
    ['an unknown key in a point', withPlace({ extra: 1 })],
    ['a wrong kind', { ...valid, place: { ...point, kind: 'old' } }],
    ['no kind', { ...valid, place: { id: PLACE } }],
    ['a Place that is not an object', { ...valid, place: 5 }],
    [
      'an existing Place with a point',
      {
        ...valid,
        place: { id: PLACE, kind: 'existing', latitude: 1 },
      },
    ],
    ['a NUL in the address', { ...valid, address: 'a\0b' }],
    ['no object', 'Ana'],
    ['a bad id with a field error', { ...valid, date: 'SOMETIME', id: 'nope' }],
  ])('gives invalid for %s', (_what, input) => {
    expect(checkPin(input)).toEqual({ error: 'invalid', ok: false });
  });
});

// PIN-01, PIN-04
describe('checkPin on input of the wrong type', () => {
  it('gives unknown for an event type or a precision that is not text', () => {
    expect(checkPin({ ...valid, eventType: 5 })).toEqual(
      failed({ eventType: 'unknown' })
    );
    expect(checkPin(withPlace({ precision: 5 }))).toEqual(
      failed({ precision: 'unknown' })
    );
  });

  it.each([
    ['a date that is not text', { ...valid, date: 5 }],
    ['an address that is not text', { ...valid, address: 5 }],
  ])('gives invalid for %s', (_what, input) => {
    expect(checkPin(input)).toEqual({ error: 'invalid', ok: false });
  });
});

const update = {
  date: 'ABT 1850',
  eventType: 'residence',
  id: PIN,
  personId: PERSON,
  place: point,
  version: 3,
};
const stays = { ...update, place: { kind: 'stays' } };

// PIN-02, PIN-04
describe('checkPinUpdate', () => {
  it('returns the Pin, the new Place and the version for a new point', () => {
    const result = checkPinUpdate({ ...update, address: ' Kloof Street ' });

    expect(result).toMatchObject({
      ok: true,
      value: {
        pin: { address: 'Kloof Street', id: PIN },
        place: { id: PLACE, latitude: -33.93, precision: 'approximate' },
        version: 3,
      },
    });
    expect(result.ok && 'kind' in result.value.place!).toBe(false);
  });

  // PIN-10
  it('returns `none` and no Place id for "none"', () => {
    const result = checkPinUpdate({ ...update, place: { kind: 'none' } });

    expect(result.ok && result.value.none).toBe(true);
    expect(result.ok && result.value.place).toBeUndefined();
    expect(result.ok && result.value.placeId).toBeUndefined();
    expect(result.ok && 'placeId' in result.value.pin).toBe(false);
  });

  it('returns no `none` for "stays"', () => {
    const result = checkPinUpdate(stays);

    expect(result.ok && 'none' in result.value).toBe(false);
  });

  it('returns no Place and no Place id for "stays"', () => {
    const result = checkPinUpdate(stays);

    expect(placeChangeOf(result)).toEqual(NO_NEW_PLACE);
  });

  // M3.3.12 D9
  it('returns the Place id and no new Place for an existing Place', () => {
    const result = checkPinUpdate({
      ...update,
      place: { id: PLACE, kind: 'existing' },
    });

    expect(result.ok && result.value.placeId).toBe(PLACE);
    expect(placeChangeOf(result)).toEqual(NO_NEW_PLACE);
  });

  // EXP-04: M3.3.13 D5
  it.each([
    ['a new point', update],
    [
      'an existing Place',
      { ...update, place: { id: PLACE, kind: 'existing' } },
    ],
    ['"stays"', stays],
  ])('returns the trimmed name of %s', (_what, input) => {
    const result = checkPinUpdate({
      ...input,
      place: { ...input.place, name: ' Rietfontein ' },
    });

    expectNameTrimmed(result);
  });

  it('returns no name when the client sends none', () => {
    const result = checkPinUpdate(stays);

    expect(result.ok && 'name' in result.value).toBe(false);
  });

  it('gives too-long for a name of 201 characters', () => {
    expect(
      checkPinUpdate({
        ...stays,
        place: { kind: 'stays', name: 'x'.repeat(201) },
      })
    ).toEqual(failed({ name: 'too-long' }));
  });

  it.each([
    [
      'a missing Person',
      { ...stays, personId: undefined },
      { personId: 'required' },
    ],
    ['a blank date', { ...stays, date: ' ' }, { date: 'required' }],
    [
      'a date that does not read',
      { ...stays, date: 'SOMETIME' },
      { date: 'syntax' },
    ],
    [
      'an unknown event type',
      { ...stays, eventType: 'wedding' },
      { eventType: 'unknown' },
    ],
    [
      'an address of 501',
      { ...stays, address: 'x'.repeat(501) },
      { address: 'too-long' },
    ],
    [
      'notes of 10,001',
      { ...stays, notes: 'x'.repeat(10_001) },
      { notes: 'too-long' },
    ],
    [
      'a latitude of 91',
      { ...update, place: { ...point, latitude: 91 } },
      { latitude: 'out-of-range' },
    ],
    [
      'a longitude that is not a number',
      { ...update, place: { ...point, longitude: 'east' } },
      { longitude: 'not-a-number' },
    ],
    [
      'an unknown precision',
      { ...update, place: { ...point, precision: 'planet' } },
      { precision: 'unknown' },
    ],
    ['a missing Place', { ...update, place: undefined }, { place: 'required' }],
  ])('gives the field error for %s', (_what, input, fields) => {
    expect(checkPinUpdate(input)).toEqual(failed(fields));
  });

  it.each([
    ['no version', { ...stays, version: undefined }],
    ['a version of 0', { ...stays, version: 0 }],
    ['a fractional version', { ...stays, version: 1.5 }],
    ['a text version', { ...stays, version: '1' }],
    ['an unknown key', { ...stays, treeId: PIN }],
    ['a wrong kind', { ...update, place: { ...point, kind: 'existing' } }],
    [
      '"none" with a name',
      { ...update, place: { kind: 'none', name: 'Rietfontein' } },
    ],
    ['"none" with an id', { ...update, place: { id: PLACE, kind: 'none' } }],
    ['"stays" with a point', { ...update, place: { ...point, kind: 'stays' } }],
    ['a bad Pin id', { ...stays, id: 'nope' }],
    ['no object', 'Ana'],
  ])('gives invalid for %s', (_what, input) => {
    expect(checkPinUpdate(input)).toEqual({ error: 'invalid', ok: false });
  });
});
