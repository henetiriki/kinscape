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
