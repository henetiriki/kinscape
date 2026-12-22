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

// BND-03
it('shows the type of a row under its name when the row has no days', () => {
  render(<ChainRows rows={[{ name: 'Transvaal', type: 'Province' }]} />);

  const [row] = screen.getAllByRole('listitem');

  expect(row.textContent).toBe('TransvaalProvince');
  expect(lines(row)).toBe(2);
});

// PIN-05
it('shows the type and the days on one small line', () => {
  render(
    <ChainRows
      rows={[
        {
          days: '1 January 1990 – 26 April 1994',
          name: 'Transvaal',
          type: 'Province',
        },
      ]}
    />
  );

  const [row] = screen.getAllByRole('listitem');

  expect(row.textContent).toBe(
    'TransvaalProvince · 1 January 1990 – 26 April 1994'
  );
  expect(lines(row)).toBe(2);
});

// BND-03
it('shows no type on a "No boundary known" row', () => {
  render(
    <ChainRows
      rows={[
        { name: 'Transvaal', type: 'Province' },
        { days: '1 January 1905 – 30 May 1910', name: 'No boundary known' },
      ]}
    />
  );

  const [, none] = screen.getAllByRole('listitem');

  expect(none.textContent).toBe(
    'No boundary known1 January 1905 – 30 May 1910'
  );
  expect(lines(none)).toBe(2);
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
