import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Wordmark } from '@ks/app/components/foundation/Wordmark';

// NFR-06
it('shows the icon as decoration beside the name', () => {
  const { container } = render(<Wordmark />);
  const icon = screen.getByRole('presentation');

  expect(icon.getAttribute('alt')).toBe('');
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByText('KinScape')).toHaveClass('h2Text');
  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the test checks that no <a> exists, with or without an href
  expect(container.querySelector('a')).toBeNull();
});

it('names the icon "KinScape" when it stands alone', () => {
  const { container } = render(<Wordmark iconOnly size='s' />);

  screen.getByRole('img', { name: 'KinScape' });
  expect(container.textContent).toBe('');
});

it('sets the name in H3 below the large step', () => {
  render(<Wordmark size='m' />);

  expect(screen.getByText('KinScape')).toHaveClass('h3Text');
});

// NFR-05
it.each(['l', 'm', 's'] as const)(
  'names the %s step, and sets no size or corner of its own',
  size => {
    render(<Wordmark size={size} />);
    const icon = screen.getByRole('presentation');

    expect(icon.getAttribute('data-size')).toBe(size);
    expect(icon.getAttribute('width')).toBeNull();
    expect(icon.getAttribute('style')).toBeNull();
  }
);

it('defaults to the large step', () => {
  render(<Wordmark />);

  expect(screen.getByRole('presentation').getAttribute('data-size')).toBe('l');
});
