import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { useVisualBottom } from '@ks/features/map/components/useVisualBottom';

type Fake = { height: number; offsetTop: number } & EventTarget;

const fakeViewport = (height: number, offsetTop = 0): Fake =>
  Object.assign(new EventTarget(), { height, offsetTop });

const Probe = ({ open }: { open: boolean }) => {
  const ref = useRef<HTMLDivElement>(null);
  const space = useVisualBottom(ref, open);

  return (
    <div data-testid='box' ref={ref}>
      {space ?? 'none'}
    </div>
  );
};

const placeBox = (top: number) =>
  vi
    .spyOn(screen.getByTestId('box'), 'getBoundingClientRect')
    .mockReturnValue({ top } as DOMRect);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// EXP-04
it('gives the space from the top of the box to the bottom of the visual viewport', () => {
  const viewport = fakeViewport(500, 20);

  vi.stubGlobal('visualViewport', viewport);

  const { rerender } = render(<Probe open={false} />);

  placeBox(120);
  rerender(<Probe open />);
  expect(screen.getByTestId('box').textContent).toBe('400');
});

// EXP-04
it('follows a resize and a scroll of the visual viewport', () => {
  const viewport = fakeViewport(500);

  vi.stubGlobal('visualViewport', viewport);

  const { rerender } = render(<Probe open={false} />);

  placeBox(100);
  rerender(<Probe open />);
  expect(screen.getByTestId('box').textContent).toBe('400');

  viewport.height = 300;
  act(() => {
    viewport.dispatchEvent(new Event('resize'));
  });
  expect(screen.getByTestId('box').textContent).toBe('200');

  viewport.offsetTop = 50;
  act(() => {
    viewport.dispatchEvent(new Event('scroll'));
  });
  expect(screen.getByTestId('box').textContent).toBe('250');
});

// EXP-04
it('stops listening when the list closes', () => {
  const viewport = fakeViewport(500);
  const remove = vi.spyOn(viewport, 'removeEventListener');

  vi.stubGlobal('visualViewport', viewport);

  const { rerender } = render(<Probe open />);

  rerender(<Probe open={false} />);
  expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
  expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
});

// EXP-04
it('reads the window height when there is no visual viewport', () => {
  vi.stubGlobal('visualViewport', null);
  vi.stubGlobal('innerHeight', 700);

  const { rerender } = render(<Probe open={false} />);

  placeBox(100);
  rerender(<Probe open />);
  expect(screen.getByTestId('box').textContent).toBe('600');
});
