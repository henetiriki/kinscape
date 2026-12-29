import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useDockHeight } from '@ks/features/map/components/useDockHeight';

// jsdom has no `ResizeObserver`; this one records what it watches. A test sends an event with `notify`.
const observer = vi.fn(
  class {
    disconnect = vi.fn();
    observe = vi.fn();
  }
);
const notify = () =>
  (observer.mock.calls as unknown as [() => void][])[0]![0]();

// The layout holds the dock box, as `MapLayout` renders it.
const setup = (height: number) => {
  const parent = document.createElement('div');
  const dock = document.createElement('div');
  let current = height;

  parent.append(dock);
  vi.spyOn(dock, 'getBoundingClientRect').mockImplementation(
    () => ({ height: current }) as DOMRect
  );

  return {
    dock,
    parent,
    ref: { current: dock },
    resize: (next: number) => {
      current = next;
    },
  };
};

const value = (parent: HTMLElement) =>
  parent.style.getPropertyValue('--dock-height');

beforeEach(() => {
  observer.mockClear();
  vi.stubGlobal('ResizeObserver', observer);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// NFR-05
it('sets --dock-height on the layout box to the height of the dock', () => {
  const { parent, ref } = setup(230);

  renderHook(() => useDockHeight(ref));
  expect(value(parent)).toBe('230px');
});

// NFR-05
it('follows a change of the dock, and stops on unmount', () => {
  const { dock, parent, ref, resize } = setup(186);
  const { unmount } = renderHook(() => useDockHeight(ref));

  expect(observer.mock.instances[0]!.observe).toHaveBeenCalledWith(dock);
  resize(214);
  act(notify);
  expect(value(parent)).toBe('214px');
  unmount();
  expect(observer.mock.instances[0]!.disconnect).toHaveBeenCalledOnce();
  expect(value(parent)).toBe('');
});

it('does nothing when no dock is mounted', () => {
  renderHook(() => useDockHeight({ current: null }));
  expect(observer).not.toHaveBeenCalled();
});
