import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { LookupCredit } from '@ks/app/components/overlays/LookupCredit';

it('links to the page that href gives', () => {
  render(<LookupCredit href='https://example.com/credit' />);
  expect(
    screen.getByRole('link', { name: 'OpenStreetMap' }).getAttribute('href')
  ).toBe('https://example.com/credit');
});

// NFR-08
it('reads "Search by Photon · © OpenStreetMap contributors"', () => {
  const { container } = render(<LookupCredit />);

  expect(container.textContent).toBe(
    'Search by Photon · © OpenStreetMap contributors'
  );
});

// NFR-08
it('links "OpenStreetMap" to its copyright page, in the tab order', () => {
  render(<LookupCredit />);

  const link = screen.getByRole('link', { name: 'OpenStreetMap' });

  expect(link.getAttribute('href')).toBe(
    'https://www.openstreetmap.org/copyright'
  );
  expect(link.getAttribute('tabindex')).toBeNull();
});
