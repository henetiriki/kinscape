import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { clickButton } from '@ks/features/map/components/__tests__/button-steps';
import { PointDetails } from '@ks/features/map/components/PointDetails';

const POINT = { latitude: -26.2, longitude: 28.04 };

// NFR-05
it('shows the point, the rows and the phone note, with no "Add a pin here"', () => {
  render(
    <PointDetails chain={<p>Transvaal</p>} onClose={vi.fn()} point={POINT} />
  );

  screen.getByText('Point on the map');
  screen.getByText('-26.200000, 28.040000');
  screen.getByText('Transvaal');
  screen.getByText(
    'Look-up only on a phone. Add people and pins on a tablet or computer.'
  );
  expect(screen.queryByText('Add a pin here')).toBeNull();
});

it('calls onClose from Close', () => {
  const onClose = vi.fn();

  render(<PointDetails onClose={onClose} point={POINT} />);
  clickButton('Close');

  expect(onClose).toHaveBeenCalledOnce();
});

it('draws no rows when it has no chain', () => {
  render(<PointDetails onClose={vi.fn()} point={POINT} />);

  expect(screen.getByRole('group', { name: 'Point details' }).textContent).toBe(
    'Point on the map-26.200000, 28.040000'
  );
});
