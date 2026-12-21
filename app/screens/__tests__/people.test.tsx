import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import '@ks/app/screens/__tests__/dev-page-mocks';
import Loading from '@ks/app/screens/people-loading/page';

// PPL-01
describe('the People screens', () => {
  it('show the loading notice with no Avatar and no progress bar', async () => {
    render(await Loading());

    screen.getByRole('heading', { name: 'People' });
    expect(screen.getByRole('status').textContent).toContain('Loading people');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('link', { name: 'Map' }).getAttribute('href')).toBe(
      '/'
    );
  });
});
