import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { stubPhone } from '@ks/__tests__/dom-stand-ins';
import Page, { metadata } from '@ks/app/screens/map-phone-search/page';
import NoPinsPage, {
  metadata as noPinsMetadata,
} from '@ks/app/screens/map-phone-search/place-no-pins/page';

vi.mock('@ks/server/auth/current.mts', () => ({ requireDevPage: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

let desktop: () => void;

beforeEach(() => {
  desktop = stubPhone();
});

afterEach(() => {
  desktop();
});

// EXP-04
it('shows "Ross" in the pill, with the open list of People and Places', async () => {
  render(await Page());

  const input = screen.getByRole<HTMLInputElement>('combobox');

  expect(input.value).toBe('Ross');
  expect(screen.getAllByRole('option')).toHaveLength(7);
  screen.getByText('Places');
  screen.getByText('3 more: type more letters');
  expect(screen.queryByText('No pins at Rietfontein in 1901.')).toBeNull();
});

// EXP-04
it('shows "Rietfontein" in the pill, a closed list and the toast, for place-no-pins', async () => {
  render(await NoPinsPage());
  expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe(
    'Rietfontein'
  );
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(screen.getByRole('status').textContent).toContain(
    'No pins at Rietfontein in 1901.'
  );
  screen.getByRole('button', { name: 'Jump to 1898' });
});

it('titles the pages', () => {
  expect(metadata.title).toBe('Map, phone search');
  expect(noPinsMetadata.title).toBe('Map, phone search, Place with no pins');
});
