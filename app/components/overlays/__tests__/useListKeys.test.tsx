import type { KeyboardEvent } from 'react';

import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { useListKeys } from '@ks/app/components/overlays/useListKeys';

// EXP-04
const key = (name: string) =>
  ({ key: name, preventDefault: vi.fn() }) as unknown as KeyboardEvent;

const setup = (count = 3) => {
  const onPick = vi.fn();
  const hook = renderHook(({ rows }) => useListKeys(rows, onPick), {
    initialProps: { rows: count },
  });

  return { ...hook, onPick };
};

const press = (
  result: { current: ReturnType<typeof useListKeys> },
  name: string
) => {
  const event = key(name);
  let used = false;

  act(() => {
    used = result.current.onKeyDown(event);
  });

  return { event, used };
};

it('moves the active row with Down, and Down twice then Enter picks the second row', () => {
  const { onPick, result } = setup();

  press(result, 'ArrowDown');
  press(result, 'ArrowDown');
  expect(result.current.active).toBe(1);

  const { event, used } = press(result, 'Enter');

  expect(used).toBe(true);
  expect(event.preventDefault).toHaveBeenCalled();
  expect(onPick).toHaveBeenCalledWith(1);
  expect(result.current.open).toBe(false);
});

it('opens with the first row active on onShow, and Down then moves to the second', () => {
  const { result } = setup();

  act(() => result.current.onShow());
  expect(result.current.open).toBe(true);
  expect(result.current.active).toBe(0);
  press(result, 'ArrowDown');
  expect(result.current.active).toBe(1);
});

it('wraps from the last row to the first on Down, and from the first to the last on Up', () => {
  const { result } = setup(2);

  press(result, 'ArrowDown');
  press(result, 'ArrowDown');
  press(result, 'ArrowDown');
  expect(result.current.active).toBe(0);
  press(result, 'ArrowUp');
  expect(result.current.active).toBe(1);
});

it('opens a closed list with Down and with Up', () => {
  const { result } = setup();

  press(result, 'ArrowUp');
  expect(result.current.open).toBe(true);
  expect(result.current.active).toBe(2);
});

it('opens a closed list on Down when there are no rows', () => {
  const { result } = setup(0);
  const { used } = press(result, 'ArrowDown');

  expect(used).toBe(true);
  expect(result.current.open).toBe(true);
  expect(result.current.active).toBe(-1);
});

it('starts again from the first row after the list closed', () => {
  const { result } = setup();

  press(result, 'ArrowDown');
  press(result, 'ArrowDown');
  act(() => result.current.setOpen(false));
  expect(result.current.active).toBe(-1);
  press(result, 'ArrowDown');
  expect(result.current.active).toBe(0);
});

it('leaves Enter and other keys alone with no active row', () => {
  const { onPick, result } = setup();
  const enter = press(result, 'Enter');
  const other = press(result, 'Escape');

  expect(enter.used).toBe(false);
  expect(enter.event.preventDefault).not.toHaveBeenCalled();
  expect(other.used).toBe(false);
  expect(onPick).not.toHaveBeenCalled();
});

it('resets the active row and opens the list when the user types', () => {
  const { result } = setup();

  press(result, 'ArrowDown');
  act(() => result.current.setOpen(false));
  act(() => result.current.onType());
  expect(result.current.open).toBe(true);
  expect(result.current.active).toBe(-1);
});

const escape = (name = 'Escape') =>
  ({
    key: name,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
  }) as unknown as KeyboardEvent;

it('closes an open list on Esc and stops the key, so the panel that holds the field stays open', () => {
  const { result } = setup();
  const event = escape();
  let used = false;

  act(() => result.current.onType());
  act(() => {
    used = result.current.onEscape(event);
  });

  expect(used).toBe(true);
  expect(event.preventDefault).toHaveBeenCalled();
  expect(event.stopPropagation).toHaveBeenCalled();
  expect(result.current.open).toBe(false);
});

it('leaves Esc alone on a closed list, and leaves other keys alone', () => {
  const { result } = setup();
  const closed = escape();
  const other = escape('a');
  let used = true;

  act(() => {
    used = result.current.onEscape(closed);
  });
  expect(used).toBe(false);
  expect(closed.preventDefault).not.toHaveBeenCalled();

  act(() => result.current.onType());
  act(() => {
    used = result.current.onEscape(other);
  });
  expect(used).toBe(false);
  expect(other.stopPropagation).not.toHaveBeenCalled();
  expect(result.current.open).toBe(true);
});

it('stops the browser from moving the caret on Down and on Up, with rows or none', () => {
  const rows = setup();
  const empty = setup(0);

  expect(
    press(rows.result, 'ArrowDown').event.preventDefault
  ).toHaveBeenCalled();
  expect(press(rows.result, 'ArrowUp').event.preventDefault).toHaveBeenCalled();
  expect(
    press(empty.result, 'ArrowUp').event.preventDefault
  ).toHaveBeenCalled();
});

it('leaves a key other than Enter alone while a row is active', () => {
  const { onPick, result } = setup();

  press(result, 'ArrowDown');

  const { event, used } = press(result, 'a');

  expect(used).toBe(false);
  expect(event.preventDefault).not.toHaveBeenCalled();
  expect(onPick).not.toHaveBeenCalled();
  expect(result.current.open).toBe(true);
  expect(result.current.active).toBe(0);
});

it('has no active row when the rows shrink to the active index', () => {
  const { rerender, result } = setup(3);

  press(result, 'ArrowUp');
  expect(result.current.active).toBe(2);
  rerender({ rows: 2 });
  expect(result.current.active).toBe(-1);
});

it('starts open when asked', () => {
  const { result } = renderHook(() => useListKeys(2, vi.fn(), true));

  expect(result.current.open).toBe(true);
  expect(result.current.active).toBe(-1);
});

it('has no active row when the rows shrink below it', () => {
  const { rerender, result } = setup(3);

  press(result, 'ArrowUp');
  expect(result.current.active).toBe(2);
  rerender({ rows: 1 });
  expect(result.current.active).toBe(-1);
});
