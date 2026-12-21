import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  CountMarker,
  OceanGroup,
} from '@ks/features/map/components/CountMarker';

// PIN-06
it('shows the number of Pins and has the name "{count} Pins" (#863 D5)', () => {
  render(<CountMarker count={3} />);

  const marker = screen.getByRole('button', { name: '3 Pins' });

  expect(marker.textContent).toBe('3');
  expect(marker.getAttribute('type')).toBe('button');
});

// EXP-08
it('has the name "{count} Pins, zoom in" when a press zooms in', () => {
  render(<CountMarker count={3} zoom />);

  screen.getByRole('button', { name: '3 Pins, zoom in' });
  expect(screen.queryByRole('button', { name: '3 Pins' })).toBeNull();
});

it('calls its click handler', () => {
  const onClick = vi.fn();

  render(<CountMarker count={12} onClick={onClick} />);
  fireEvent.click(screen.getByRole('button', { name: '12 Pins' }));

  expect(onClick).toHaveBeenCalledOnce();
});

// PIN-02
it('draws the selection ring only while selected (#862 D3)', () => {
  const { rerender } = render(<CountMarker count={3} selected />);

  expect(screen.getAllByTestId('ring')).toHaveLength(1);
  const ring = screen.getByTestId('ring');

  expect(ring.getAttribute('aria-hidden')).toBe('true');

  rerender(<CountMarker count={3} />);

  expect(screen.queryByTestId('ring')).toBeNull();
});

// PIN-10
describe('OceanGroup', () => {
  it('has the name "No known place · {n} Pins" and shows the label', () => {
    render(<OceanGroup count={3} />);

    const group = screen.getByRole('img', { name: 'No known place · 3 Pins' });

    expect(group.textContent).toBe('No known place · 3');
  });

  it('has the name "No known place · 1 Pin" for one Pin', () => {
    render(<OceanGroup count={1} />);

    const group = screen.getByRole('img', { name: 'No known place · 1 Pin' });

    expect(group.textContent).toBe('No known place · 1');
  });

  it('is no button, and takes no focus, with no handler', () => {
    render(<OceanGroup count={3} />);

    const group = screen.getByRole('img', { name: 'No known place · 3 Pins' });

    expect(screen.queryByRole('button')).toBeNull();
    expect(group.getAttribute('tabindex')).toBeNull();
  });

  it('is a button that calls its handler with a handler', () => {
    const onClick = vi.fn();

    render(<OceanGroup count={3} onClick={onClick} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'No known place · 3 Pins' })
    );

    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows a card look from its state, on the button only', () => {
    const { rerender } = render(
      <OceanGroup count={3} onClick={() => {}} state='hover' />
    );

    expect(screen.getByRole('button').dataset.state).toBe('hover');

    rerender(<OceanGroup count={3} state='hover' />);

    expect(screen.getByRole('img').dataset.state).toBeUndefined();
  });

  it('draws the selection ring only while selected', () => {
    const { rerender } = render(<OceanGroup count={3} selected />);

    expect(screen.getAllByTestId('ring')).toHaveLength(1);
    expect(screen.getByTestId('ring').getAttribute('aria-hidden')).toBe('true');

    rerender(<OceanGroup count={3} />);

    expect(screen.queryByTestId('ring')).toBeNull();
  });
});

it('shows a card look from its state', () => {
  render(<CountMarker count={3} state='hover' />);

  expect(screen.getByRole('button', { name: '3 Pins' }).dataset.state).toBe(
    'hover'
  );
});
