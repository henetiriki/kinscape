import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import Page, { metadata } from '@ks/app/screens/map-phone-search/page';

vi.mock('@ks/server/auth/current.mts', () => ({ requireDevPage: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

const phone = () => {
  window.matchMedia = (() => ({
    addEventListener: () => {},
    matches: true,
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
};

// EXP-04
it('shows "Ross" in the pill, with the open list of People and Places', async () => {
  phone();
  render(await Page({ searchParams: Promise.resolve({}) }));

  const input = screen.getByRole<HTMLInputElement>('combobox');

  expect(input.value).toBe('Ross');
  expect(screen.getAllByRole('option')).toHaveLength(7);
  screen.getByText('Places');
  screen.getByText('3 more: type more letters');
  expect(screen.queryByText('No pins at Rietfontein in 1901.')).toBeNull();
});

// EXP-04
it('shows "Rietfontein" in the pill, a closed list and the toast, for place-no-pins', async () => {
  phone();
  render(
    await Page({ searchParams: Promise.resolve({ variant: 'place-no-pins' }) })
  );
  expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe(
    'Rietfontein'
  );
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(screen.getByRole('status').textContent).toContain(
    'No pins at Rietfontein in 1901.'
  );
  screen.getByRole('button', { name: 'Jump to 1898' });
});

it('ignores a variant that it does not know', async () => {
  phone();
  render(await Page({ searchParams: Promise.resolve({ variant: ['x'] }) }));
  expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('Ross');
});

it('titles the page', () => {
  expect(metadata.title).toBe('Map, phone search');
});
