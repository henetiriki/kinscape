import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  notify,
  observer,
} from '@ks/features/map/components/__tests__/resize-observer';
import { useDockHeight } from '@ks/features/map/components/useDockHeight';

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
