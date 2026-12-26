import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoPinsNotice } from '@ks/features/map/components/NoPinsNotice';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

const setup = (props: Partial<Parameters<typeof NoPinsNotice>[0]> = {}) => {
  const onClear = vi.fn();
  const onJump = vi.fn();
  const onClose = vi.fn();

  render(
    <NoPinsNotice
      filtered={false}
      mapDay={toDay('1850-03-04')}
      nearest={undefined}
      onClear={onClear}
      onClose={onClose}
      onJump={onJump}
      phone={false}
      {...props}
    />
  );

  return { onClear, onClose, onJump };
};

/** The text of each action button: the Close icon button has no text. */
const actionLabels = () =>
  screen
    .queryAllByRole('button')
    .filter(button => button.getAttribute('aria-label') !== 'Close')
    .map(button => button.textContent);

// MAP-03
describe('NoPinsNotice', () => {
  it('names the year and the tree, and offers no button when nothing can help', () => {
    setup();

    screen.getByText('No pins in 1850');
    screen.getByText('Nobody in your tree is pinned to this date.');
    expect(actionLabels()).toEqual([]);
    // eslint-disable-next-line testing-library/no-node-access -- the empty button row has no role or text to query
    expect(document.body.querySelector('.actions')).toBeNull();
  });

  it('offers Jump to the nearest year alone, and jumps to the nearest day', () => {
    const { onJump } = setup({ nearest: toDay('1901-06-14') });

    expect(actionLabels()).toEqual(['Jump to 1901']);
    fireEvent.click(screen.getByRole('button', { name: 'Jump to 1901' }));
    expect(onJump).toHaveBeenCalledExactlyOnceWith(toDay('1901-06-14'));
  });

  it('offers Clear filters alone when a filter is on and no Pin is near', () => {
    const { onClear } = setup({ filtered: true });

    screen.getByText('Nobody in your filters is pinned to this date.');
    expect(actionLabels()).toEqual(['Clear filters']);
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('calls onClose when Close is pressed', () => {
    const { onClose } = setup();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('offers Jump to first and Clear filters second', () => {
    setup({ filtered: true, nearest: toDay('1901-06-14') });

    expect(actionLabels()).toEqual(['Jump to 1901', 'Clear filters']);
  });
});
