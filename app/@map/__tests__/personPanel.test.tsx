import { describe, expect, it, vi } from 'vitest';

import type { PersonId } from '@ks/lib/domain/ids/types.ts';
import type { ListedPin, PersonPins } from '@ks/lib/domain/pins/types.ts';

import {
  editMoveOf,
  focusOf,
  personViewOf,
  pinMoveOf,
} from '@ks/app/@map/personPanel';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

// EXP-05. Data is synthetic.
const ID = '01900000-0000-7000-9000-000000000001' as PersonId;
const DATA = {
  person: { givenNames: 'Jan', surname: 'Botha' },
  pins: [],
} as unknown as PersonPins;
const idle = {
  error: null,
  isError: false,
  isFetching: false,
  refetch: vi.fn(),
};

describe('personViewOf', () => {
  it('is unknown for an id that failed validation', () => {
    expect(personViewOf({ id: undefined, query: idle })).toEqual({
      state: 'unknown',
    });
  });

  it('is loaded with data, even after a failed reload', () => {
    expect(
      personViewOf({
        id: ID,
        query: { ...idle, data: DATA, error: new Error('x'), isError: true },
      })
    ).toEqual({ pins: DATA, state: 'loaded' });
  });

  it('is unknown on a 404', () => {
    const error = Object.assign(new Error('x'), { status: 404 });

    expect(
      personViewOf({ id: ID, query: { ...idle, error, isError: true } })
    ).toEqual({ state: 'unknown' });
  });

  it('is failed on another error, and "Try again" asks again', () => {
    const refetch = vi.fn();
    const view = personViewOf({
      id: ID,
      name: 'Jan Botha',
      query: { ...idle, error: new Error('x'), isError: true, refetch },
    });

    expect(view).toMatchObject({ name: 'Jan Botha', state: 'failed' });
    (view as { onRetry: () => void }).onRetry();
    expect(refetch).toHaveBeenCalledOnce();
  });

  it('is loading with the name while the load runs, and while a retry runs', () => {
    expect(personViewOf({ id: ID, name: 'Jan Botha', query: idle })).toEqual({
      name: 'Jan Botha',
      state: 'loading',
    });
    expect(
      personViewOf({
        id: ID,
        query: {
          ...idle,
          error: new Error('x'),
          isError: true,
          isFetching: true,
        },
      })
    ).toEqual({ name: undefined, state: 'loading' });
  });
});

describe('pinMoveOf', () => {
  const PIN = {
    chain: [],
    date1: '1850',
    eventType: 'residence',
    id: '01900000-0000-7000-b000-000000000001',
    latitude: -33.9,
    longitude: 18.4,
    personId: ID,
    placeId: '01900000-0000-7000-a000-000000000001',
    qualifier: 'EXACT',
    span: { validFrom: toDay('1850-01-01'), validTo: null },
  } as unknown as ListedPin;
  const base = {
    lastDay: toDay('2026-10-21'),
    name: 'Jan Botha',
    onOpen: vi.fn(),
    pin: PIN,
    years: 5,
  };

  it('moves to a kept Pin, and opens its popup when the move ends', () => {
    const { message, move } = pinMoveOf({ ...base, keeps: () => true });

    expect(message).toBeUndefined();
    expect(move?.position).toEqual([18.4, -33.9]);
    move?.onEnd?.();
    expect(base.onOpen).toHaveBeenCalledWith(PIN.id);
  });

  it('moves to a hidden Pin, with the message of the filters', () => {
    const { message, move } = pinMoveOf({ ...base, keeps: () => false });

    expect(message).toMatchObject({ kind: 'filters', name: 'Jan Botha' });
    expect(move?.position).toEqual([18.4, -33.9]);
  });

  it('moves nothing for a Pin that the map cannot show', () => {
    const { move } = pinMoveOf({
      ...base,
      keeps: () => true,
      pin: { ...PIN, latitude: 10, longitude: 10 },
    });

    expect(move).toBeUndefined();
  });
});

describe('editMoveOf', () => {
  const PIN = {
    chain: [],
    date1: '1850',
    eventType: 'residence',
    id: '01900000-0000-7000-b000-000000000001',
    latitude: -33.9,
    longitude: 18.4,
    personId: ID,
    placeId: '01900000-0000-7000-a000-000000000001',
    qualifier: 'EXACT',
    span: { validFrom: toDay('1850-01-01'), validTo: null },
  } as unknown as ListedPin;
  const base = {
    lastDay: toDay('2026-10-21'),
    name: 'Jan Botha',
    pin: PIN,
    years: 5,
  };

  it('moves to a kept Pin with no end step, so no popup opens', () => {
    const move = editMoveOf({ ...base, keeps: () => true });

    expect(move?.position).toEqual([18.4, -33.9]);
    expect(move?.day).toBe(
      pinMoveOf({ ...base, keeps: () => true, onOpen: vi.fn() }).move?.day
    );
    expect(move).not.toHaveProperty('onEnd');
  });

  it('moves to a hidden Pin the same way', () => {
    expect(editMoveOf({ ...base, keeps: () => false })?.position).toEqual([
      18.4, -33.9,
    ]);
  });

  it('moves nothing for a Pin that the map cannot show', () => {
    expect(
      editMoveOf({
        ...base,
        keeps: () => true,
        pin: { ...PIN, latitude: 10, longitude: 10 },
      })
    ).toBeUndefined();
  });
});

describe('focusOf', () => {
  const pins = [
    { id: 'a' },
    { id: 'b' },
    { id: 'c' },
  ] as unknown as ListedPin[];

  it('gives the position of the row of the same Person', () => {
    expect(focusOf({ personId: ID, pinId: 'b' }, ID, pins)).toBe(1);
  });

  it('gives Close when the Pin left the list', () => {
    expect(focusOf({ personId: ID, pinId: 'x' }, ID, pins)).toBe('close');
  });

  it('gives Close when the panel is of another Person', () => {
    expect(focusOf({ personId: ID, pinId: 'a' }, '02' as PersonId, pins)).toBe(
      'close'
    );
  });
});
