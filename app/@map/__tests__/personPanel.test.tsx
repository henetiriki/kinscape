import { describe, expect, it, vi } from 'vitest';

import type { useSearchMessage } from '@ks/app/@map/usePersonSearch';
import type { ShellMap } from '@ks/features/map';
import type { PersonId, PinId } from '@ks/lib/domain/ids/types.ts';
import type {
  ListedPin,
  PersonPins,
  UnmappedPin,
} from '@ks/lib/domain/pins/types.ts';

import {
  editMoveOf,
  focusOf,
  personViewOf,
  pinMoveOf,
  rowActionsOf,
} from '@ks/app/@map/personPanel';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { OCEAN_POINT, OCEAN_ZOOM } from '@ks/lib/domain/map/view.mts';

type Messages = ReturnType<typeof useSearchMessage>;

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
const base = { lastDay: toDay('2026-10-21'), pin: PIN, years: 5 };

describe('pinMoveOf', () => {
  const rowClick = { ...base, name: 'Jan Botha', onOpen: vi.fn() };

  it('moves to a kept Pin, and opens its popup when the move ends', () => {
    const { message, move } = pinMoveOf({ ...rowClick, keeps: () => true });

    expect(message).toBeUndefined();
    expect(move?.position).toEqual([18.4, -33.9]);
    move?.onEnd?.();
    expect(rowClick.onOpen).toHaveBeenCalledWith(PIN.id);
  });

  it('moves to a hidden Pin, with the message of the filters', () => {
    const { message, move } = pinMoveOf({ ...rowClick, keeps: () => false });

    expect(message).toMatchObject({ kind: 'filters', name: 'Jan Botha' });
    expect(move?.position).toEqual([18.4, -33.9]);
  });

  it('moves nothing for a Pin that the map cannot show', () => {
    const { move } = pinMoveOf({
      ...rowClick,
      keeps: () => true,
      pin: { ...PIN, latitude: 10, longitude: 10 },
    });

    expect(move).toBeUndefined();
  });
});

describe('editMoveOf', () => {
  it('moves to a kept Pin with no end step, so no popup opens', () => {
    const move = editMoveOf({ ...base, keeps: () => true });

    expect(move?.position).toEqual([18.4, -33.9]);
    expect(move?.day).toBe(
      pinMoveOf({
        ...base,
        keeps: () => true,
        name: 'Jan Botha',
        onOpen: vi.fn(),
      }).move?.day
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

describe('rowActionsOf', () => {
  const setup = (phone: boolean, keeps: () => boolean) => {
    const map = {
      foldSheet: vi.fn(),
      lastDay: toDay('2026-10-21'),
      moveTo: vi.fn(),
    } as unknown as ShellMap;
    const args = {
      close: vi.fn(),
      keeps,
      leave: vi.fn(),
      messages: { close: vi.fn(), show: vi.fn() } as unknown as Messages,
      name: () => 'Jan Botha',
      openPin: vi.fn(),
      phone,
      remember: vi.fn(),
      years: 5,
    };

    return { args, map, ...rowActionsOf(map, args) };
  };

  // EXP-05
  it('closes the sheet and moves the map on a phone row tap', () => {
    const { args, map, onSelect } = setup(true, () => true);

    onSelect(PIN);

    expect(args.leave).toHaveBeenCalledOnce();
    expect(map.moveTo).toHaveBeenCalledOnce();
    expect(map.foldSheet).not.toHaveBeenCalled();
    expect(args.messages.close).toHaveBeenCalledOnce();
  });

  // EXP-05
  it('shows the filters message and folds the date sheet for a hidden Pin on a phone', () => {
    const { args, map, onSelect } = setup(true, () => false);

    onSelect(PIN);

    expect(args.leave).toHaveBeenCalledOnce();
    expect(args.messages.show).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'filters' })
    );
    expect(map.foldSheet).toHaveBeenCalledOnce();
  });

  // EXP-05
  it('leaves the panel open on a desktop row tap', () => {
    const { args, map, onSelect } = setup(false, () => false);

    onSelect(PIN);

    expect(args.leave).not.toHaveBeenCalled();
    expect(map.foldSheet).not.toHaveBeenCalled();
    expect(map.moveTo).toHaveBeenCalledOnce();
  });

  // NFR-05
  it('gives a phone no "Edit"', () => {
    expect(setup(true, () => true).onEdit).toBeUndefined();
  });
});

describe('focusOf', () => {
  const pins = [
    { id: 'a' },
    { id: 'b' },
    { id: 'c' },
  ] as unknown as ListedPin[];

  const idOf = (id: string) => id as PinId;
  const data = { pins, unmapped: [] };

  it('gives the position of the row of the same Person', () => {
    expect(focusOf({ personId: ID, pinId: idOf('b') }, ID, data)).toBe(1);
  });

  it('gives Close when the Pin left the list', () => {
    expect(focusOf({ personId: ID, pinId: idOf('x') }, ID, data)).toBe('close');
  });

  it('gives Close when the panel is of another Person', () => {
    expect(
      focusOf({ personId: ID, pinId: idOf('a') }, '02' as PersonId, data)
    ).toBe('close');
  });

  // PIN-10
  it('gives the position of the row of an Unmapped pin, after the Pins', () => {
    expect(
      focusOf({ personId: ID, pinId: idOf('u') }, ID, {
        pins: [],
        unmapped: [{ id: idOf('t') }, { id: idOf('u') }] as UnmappedPin[],
      })
    ).toBe(1);
  });
});

// PIN-10
describe('an Unmapped pin', () => {
  const UNMAPPED = {
    date1: '1840',
    eventType: 'residence',
    id: '01900000-0000-7000-b000-000000000002',
    personId: ID,
    qualifier: 'EXACT',
    span: { validFrom: toDay('1840-01-01'), validTo: toDay('1856-01-01') },
  } as unknown as UnmappedPin;
  const both = { ...base, pin: UNMAPPED };

  // PIN-10
  it('moves to the ocean group at zoom 6 on a press, and opens the list when the move ends', () => {
    const onOpen = vi.fn();
    const { message, move } = pinMoveOf({
      ...both,
      keeps: () => true,
      name: 'Jan Botha',
      onOpen,
    });

    expect(message).toBeUndefined();
    expect(move).toEqual({
      day: toDay('1840-01-01'),
      onEnd: expect.any(Function),
      position: OCEAN_POINT,
      zoom: OCEAN_ZOOM,
    });
    move!.onEnd!();
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('ocean');
  });

  it('makes the same move on "Edit", and "Edit" gives no Place id', () => {
    const edit = vi.fn();
    const moveTo = vi.fn();
    const map = { lastDay: base.lastDay, moveTo } as unknown as ShellMap;
    const { onEdit } = rowActionsOf(map, {
      close: vi.fn(),
      edit,
      keeps: () => true,
      leave: vi.fn(),
      messages: { close: vi.fn(), show: vi.fn() } as unknown as Messages,
      name: () => 'Jan Botha',
      openPin: vi.fn(),
      phone: false,
      remember: vi.fn(),
      years: 5,
    });

    onEdit!(UNMAPPED);

    expect(moveTo).toHaveBeenCalledWith({
      day: toDay('1840-01-01'),
      position: OCEAN_POINT,
      zoom: OCEAN_ZOOM,
    });
    expect(edit).toHaveBeenCalledExactlyOnceWith(UNMAPPED.id, undefined);
  });

  it('shows the filters message with no Pin when the filters hide it', () => {
    const { message } = pinMoveOf({
      ...both,
      keeps: () => false,
      name: 'Jan Botha',
      onOpen: vi.fn(),
    });

    expect(message).toEqual({ kind: 'filters', name: 'Jan Botha' });
  });
});
