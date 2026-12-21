import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

import type { FanPin } from '@ks/features/map/types';

import { PlaceMarker } from '@ks/features/map/components/PlaceMarker';

const PINS: FanPin[] = [
  { event: 'residence', id: 'p1', reading: 'From 1890 to 1905' },
  { event: 'birth', id: 'p2', reading: 'In 1901' },
  { event: 'marriage', id: 'p3', reading: 'In 1899' },
];

const fanned = () => screen.queryAllByRole('button').length > 1;

const setup = (selected?: boolean) => {
  const onOpen = vi.fn();
  const view = render(
    <div>
      <PlaceMarker onOpen={onOpen} pins={PINS} selected={selected} />
      <p>Elsewhere</p>
    </div>
  );
  const marker = () => screen.getByRole('button', { name: '3 Pins' });

  return { marker, onOpen, view };
};

// EXP-08
describe('PlaceMarker that zooms in', () => {
  const zooming = () => {
    const onZoom = vi.fn();

    render(<PlaceMarker onOpen={vi.fn()} onZoom={onZoom} pins={PINS} />);

    return {
      marker: () => screen.getByRole('button', { name: '3 Pins, zoom in' }),
      onZoom,
    };
  };

  it('has the name "3 Pins, zoom in"', () => {
    expect(zooming().marker().textContent).toBe('3');
  });

  it('fans no Pin out on hover', () => {
    zooming();
    fireEvent.pointerEnter(screen.getByTestId('place-marker'), {
      pointerType: 'mouse',
    });

    expect(fanned()).toBe(false);
  });

  it('zooms in on a press, and fans no Pin out', () => {
    const { marker, onZoom } = zooming();

    fireEvent.click(marker(), { detail: 1 });

    expect(onZoom).toHaveBeenCalledExactlyOnceWith(false);
    expect(fanned()).toBe(false);
  });

  it('tells a press by keyboard from a press by mouse', () => {
    const { marker, onZoom } = zooming();

    fireEvent.click(marker(), { detail: 0 });

    expect(onZoom).toHaveBeenCalledExactlyOnceWith(true);
  });

  // NFR-05
  it('zooms in on a tap', () => {
    const { marker, onZoom } = zooming();

    fireEvent.pointerEnter(screen.getByTestId('place-marker'), {
      pointerType: 'touch',
    });
    fireEvent.click(marker(), { detail: 1 });

    expect(onZoom).toHaveBeenCalledOnce();
    expect(fanned()).toBe(false);
  });
});

describe('PlaceMarker', () => {
  // PIN-06
  it('shows one marker with the count and no fan at first', () => {
    const { marker } = setup();

    expect(marker().textContent).toBe('3');
    expect(fanned()).toBe(false);
  });

  // PIN-06
  it('fans the Pins out on hover and folds them when the mouse leaves', () => {
    setup();
    const place = screen.getByTestId('place-marker');

    fireEvent.pointerEnter(place, { pointerType: 'mouse' });
    expect(screen.getAllByRole('button')).toHaveLength(4);

    fireEvent.pointerLeave(place, { pointerType: 'mouse' });
    expect(fanned()).toBe(false);
  });

  // PIN-06: a browser can skip the leave event when the fan replaces the button under the pointer (B1443).
  it('folds the fan when the mouse moves outside it, with no leave event', () => {
    setup();
    fireEvent.pointerEnter(screen.getByTestId('place-marker'), {
      pointerType: 'mouse',
    });
    expect(fanned()).toBe(true);

    fireEvent.pointerMove(screen.getByText('Elsewhere'), {
      pointerType: 'mouse',
    });
    expect(fanned()).toBe(false);
  });

  // PIN-06
  it('keeps the fan open while the mouse moves over it, and when a touch moves elsewhere', () => {
    const { marker } = setup();

    fireEvent.pointerEnter(screen.getByTestId('place-marker'), {
      pointerType: 'mouse',
    });
    fireEvent.pointerMove(marker(), { pointerType: 'mouse' });
    expect(fanned()).toBe(true);

    fireEvent.pointerMove(screen.getByText('Elsewhere'), {
      pointerType: 'touch',
    });
    expect(fanned()).toBe(true);
  });

  // PIN-06
  it('does not fan out when a touch enters it', () => {
    setup();

    fireEvent.pointerEnter(screen.getByTestId('place-marker'), {
      pointerType: 'touch',
    });

    expect(fanned()).toBe(false);
  });

  // PIN-06
  it('fans the Pins out on the first tap, and folds them on a tap elsewhere', () => {
    const { marker } = setup();

    fireEvent.click(marker());
    expect(fanned()).toBe(true);
    // The open marker rises over its neighbours on the map.
    expect(screen.getByTestId('place-marker').dataset.open).toBe('true');

    fireEvent.pointerDown(marker());
    expect(fanned()).toBe(true);

    fireEvent.pointerDown(screen.getByText('Elsewhere'));
    expect(fanned()).toBe(false);
    expect(screen.getByTestId('place-marker').dataset.open).toBeUndefined();
  });

  // PIN-06
  it('opens a tapped Pin and folds the fan (#860 plan D3)', () => {
    const { marker, onOpen } = setup();

    fireEvent.click(marker());
    fireEvent.click(screen.getByRole('button', { name: 'Birth, in 1901' }));

    expect(onOpen).toHaveBeenCalledWith('p2');
    expect(fanned()).toBe(false);
  });

  // PIN-02
  it('shows the selection ring when the open Pin is one of its Pins (#862 D3)', () => {
    setup(true);

    expect(screen.getAllByTestId('ring')).toHaveLength(1);
  });

  // PIN-06
  it('takes its page listeners off when the fan folds and when it unmounts', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');

    onTestFinished(() => {
      add.mockRestore();
      remove.mockRestore();
    });

    const { marker, view } = setup();
    const listeners = (spy: typeof add) =>
      spy.mock.calls
        .filter(([type]) => type === 'pointerdown' || type === 'pointermove')
        .map(([type, handler]) => [type, handler]);

    fireEvent.click(marker());
    expect(listeners(add)).toHaveLength(2);
    fireEvent.pointerDown(screen.getByText('Elsewhere'));
    expect(listeners(remove)).toEqual(listeners(add));

    fireEvent.click(marker());
    view.unmount();
    expect(listeners(remove)).toHaveLength(4);
    expect(listeners(remove).slice(2)).toEqual(listeners(add).slice(2));
  });
});
