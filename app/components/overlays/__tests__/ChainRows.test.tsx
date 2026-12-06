import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { ChainRows } from '@ks/app/components/overlays/ChainRows';

// MAP-07
it('shows one row for each name, in order', () => {
  render(<ChainRows rows={[{ name: 'Transvaal' }, { name: 'Gauteng' }]} />);

  expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual(
    ['Transvaal', 'Gauteng']
  );
});

it('says that no boundary is known when the list is empty', () => {
  render(<ChainRows rows={[]} />);

  screen.getByText('No boundary known on this date');
  expect(screen.queryByRole('list')).toBeNull();
});

it('shows the loading bar, and no text, while the rows load', () => {
  const { container } = render(<ChainRows rows='loading' />);

  screen.getByTestId('loading-bar');
  expect(container.textContent).toBe('');
});
