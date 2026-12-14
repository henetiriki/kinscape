import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { ChainRows } from '@ks/app/components/overlays/ChainRows';

/** How many lines a row draws: its name and its days. */
const lines = (row: HTMLElement) => row.children.length;

// MAP-07
it('shows one row for each name, in order', () => {
  render(<ChainRows rows={[{ name: 'Transvaal' }, { name: 'Gauteng' }]} />);

  expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual(
    ['Transvaal', 'Gauteng']
  );
});

// MAP-07: `politiesAt` sorts by name and then by Polity id, so two rows can share a name.
it('shows each of two rows that share a name, with no duplicate key', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});

  render(<ChainRows rows={[{ name: 'Alpha' }, { name: 'Alpha' }]} />);

  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(error).not.toHaveBeenCalled();
  error.mockRestore();
});

// PIN-05
it('shows the days of a row under its name', () => {
  render(
    <ChainRows
      rows={[
        { days: '1 January 1990 – 26 April 1994', name: 'Transvaal' },
        { name: 'Gauteng' },
      ]}
    />
  );

  const [dated, plain] = screen.getAllByRole('listitem');

  expect(dated.textContent).toBe('Transvaal1 January 1990 – 26 April 1994');
  expect(plain.textContent).toBe('Gauteng');
  expect(lines(dated)).toBe(2);
  // A row with no days holds its name only, with no empty line under it.
  expect(lines(plain)).toBe(1);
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
