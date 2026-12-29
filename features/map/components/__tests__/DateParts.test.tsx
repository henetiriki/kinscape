import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { clickButton } from '@ks/features/map/components/__tests__/button-steps';
import { ContestedNote } from '@ks/features/map/components/ContestedNote';
import { DateKeyHints } from '@ks/features/map/components/DateKeyHints';
import { JumpTo } from '@ks/features/map/components/JumpTo';
import { PlayButton } from '@ks/features/map/components/PlayButton';

// NFR-06
it('names the pill and the round Play the same', () => {
  const onClick = vi.fn();
  const { unmount } = render(<PlayButton onClick={onClick} />);

  clickButton('Play through time');
  screen.getByText('Play');
  expect(onClick).toHaveBeenCalled();
  unmount();
  render(<PlayButton round />);
  screen.getByRole('button', { name: 'Play through time' });
  expect(screen.queryByText('Play')).toBeNull();
});

it('jumps to an epoch and marks the current one', () => {
  const onJump = vi.fn();

  render(
    <JumpTo
      current={1902}
      epochs={[{ year: 1652 }, { year: 1902 }, { label: 'Today', year: 2026 }]}
      onJump={onJump}
    />
  );
  expect(
    screen.getByRole('button', { name: '1902' }).getAttribute('aria-current')
  ).toBe('true');
  expect(
    screen.getByRole('button', { name: '1652' }).hasAttribute('aria-current')
  ).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: '1652' }));
  expect(onJump).toHaveBeenCalledWith(1652);
  fireEvent.click(screen.getByRole('button', { name: 'Today' }));
  expect(onJump).toHaveBeenLastCalledWith(2026);
});

// MAP-09
it('counts the contested claims, and shows nothing at none', () => {
  const { container, rerender } = render(<ContestedNote count={2} />);

  screen.getByText('2 contested claims on this date');
  rerender(<ContestedNote count={1} />);
  screen.getByText('1 contested claim on this date');
  rerender(<ContestedNote count={0} />);
  expect(container.textContent).toBe('');
});

// BND-04, NFR-05
it('keeps its box at none, one and two claims with keep, and the same width text', () => {
  const sizer = '2 contested claims on this date';
  const { rerender } = render(<ContestedNote count={0} keep />);

  expect(screen.getByTestId('contested-note').textContent).toBe('');
  expect(screen.getByTestId('contested-note').dataset.widest).toBe(sizer);
  rerender(<ContestedNote count={1} keep />);
  expect(screen.getByTestId('contested-note').textContent).toBe(
    '1 contested claim on this date'
  );
  expect(screen.getByTestId('contested-note').dataset.widest).toBe(sizer);
  rerender(<ContestedNote count={2} keep />);
  expect(screen.getByTestId('contested-note').textContent).toBe(sizer);
});

// BND-04
it('draws no box at none without keep', () => {
  render(<ContestedNote count={0} />);
  expect(screen.queryByTestId('contested-note')).toBeNull();
});

// NFR-06
it('says what the date keys do at the precision', () => {
  render(<DateKeyHints precision='month' />);
  expect(screen.getByText(',')).toBeVisible();
  expect(screen.getByText('.')).toBeVisible();
  expect(screen.queryByText('←')).toBeNull();
  expect(screen.getByText(/1 month · with/)).toBeVisible();
  expect(screen.getByText('Shift')).toBeVisible();
});
