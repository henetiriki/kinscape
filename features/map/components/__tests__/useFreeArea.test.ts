import type { RefObject } from 'react';

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useFreeArea } from '@ks/features/map/components/useFreeArea';

type Box = { bottom: number; left: number; right: number; top: number };

// jsdom has no `ResizeObserver`; this one records what it watches. A test sends an event with `notify`.
const observer = vi.fn(
  class {
    disconnect = vi.fn();
    observe = vi.fn();
  }
);
const notify = () =>
  (observer.mock.calls as unknown as [() => void][])[0]![0]();

const boxOf = ({ bottom, left, right, top }: Box) =>
  ({
    bottom,
    height: bottom - top,
    left,
    right,
    top,
    width: right - left,
  }) as DOMRect;

const layout = boxOf({ bottom: 800, left: 0, right: 1000, top: 0 });

// The layout holds the overlay box, as `MapLayout` renders it.
const setup = (overlayBox: Box) => {
  const parent = document.createElement('div');
  const overlay = document.createElement('div');
  let box = overlayBox;

  parent.append(overlay);
  vi.spyOn(parent, 'getBoundingClientRect').mockReturnValue(layout);
  vi.spyOn(overlay, 'getBoundingClientRect').mockImplementation(() =>
    boxOf(box)
  );

  return {
    move: (next: Box) => {
      box = next;
    },
    overlay,
    parent,
    // A `useRef` object keeps its identity between renders.
    ref: { current: overlay },
  };
};

// The gaps of an overlay box 368px from the left of the layout, 88px from its top and 200px from its bottom.
const BOX_GAPS = { bottom: 200, left: 368, right: 24, top: 88 };

const gapsOf = (ref: RefObject<HTMLElement | null>) =>
  renderHook(() => useFreeArea(ref)).result.current;

beforeEach(() => {
  observer.mockClear();
  vi.stubGlobal('ResizeObserver', observer);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// NFR-05
it('gives the gaps between each edge of the overlay box and the layout', () => {
  const { ref } = setup({ bottom: 600, left: 368, right: 976, top: 88 });

  expect(gapsOf(ref)).toEqual(BOX_GAPS);
});

// NFR-05, NFR-06
it('leaves a free area of 1px when the overlay box has no height or width', () => {
  const { ref } = setup({ bottom: 648, left: 1000, right: 1000, top: 648 });
  const { result } = renderHook(() => useFreeArea(ref));

  expect(result.current).toEqual({
    bottom: 151,
    left: 1000,
    right: 0,
    top: 648,
  });
});

// NFR-05, NFR-06
it('leaves a free area of 1px wide when the left gap takes all but 1px', () => {
  const { ref } = setup({ bottom: 600, left: 999, right: 999, top: 88 });
  const { result } = renderHook(() => useFreeArea(ref));

  expect(result.current).toEqual({
    bottom: 200,
    left: 999,
    right: 0,
    top: 88,
  });
});

// NFR-05
it('follows a change of the overlay box', () => {
  const { move, ref } = setup({
    bottom: 600,
    left: 368,
    right: 976,
    top: 88,
  });
  const { result } = renderHook(() => useFreeArea(ref));

  move({ bottom: 560, left: 368, right: 960, top: 100 });
  act(notify);

  expect(result.current).toEqual({
    bottom: 240,
    left: 368,
    right: 40,
    top: 100,
  });
});

it('keeps the same object when no edge moved', () => {
  const { ref } = setup({ bottom: 600, left: 368, right: 976, top: 88 });
  const { result } = renderHook(() => useFreeArea(ref));
  const first = result.current;

  act(notify);

  expect(result.current).toBe(first);
});

it('watches the overlay box and the layout, and stops on unmount', () => {
  const { overlay, parent, ref } = setup({
    bottom: 600,
    left: 368,
    right: 976,
    top: 88,
  });
  const { unmount } = renderHook(() => useFreeArea(ref));

  expect(observer).toHaveBeenCalledOnce();

  const [{ disconnect, observe }] = observer.mock.instances;

  expect(observe).toHaveBeenCalledTimes(2);
  expect(observe).toHaveBeenNthCalledWith(1, overlay);
  expect(observe).toHaveBeenNthCalledWith(2, parent);
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});

// NFR-05
it('watches the new box when the overlay changes', () => {
  const first = setup({ bottom: 600, left: 368, right: 976, top: 88 });
  const second = setup({ bottom: 500, left: 100, right: 900, top: 50 });
  const { rerender, result } = renderHook(({ ref }) => useFreeArea(ref), {
    initialProps: { ref: first.ref },
  });

  expect(result.current?.left).toBe(368);
  rerender({ ref: second.ref });
  expect(result.current?.left).toBe(100);
  expect(observer.mock.instances[0]!.disconnect).toHaveBeenCalledOnce();
});

// NFR-05
it('measures the left and top gaps from the layout, not from the page', () => {
  const { overlay, parent, ref } = setup({
    bottom: 650,
    left: 468,
    right: 1076,
    top: 138,
  });

  vi.spyOn(parent, 'getBoundingClientRect').mockReturnValue(
    boxOf({ bottom: 850, left: 100, right: 1100, top: 50 })
  );
  expect(overlay.parentElement).toBe(parent);

  expect(gapsOf(ref)).toEqual(BOX_GAPS);
});
