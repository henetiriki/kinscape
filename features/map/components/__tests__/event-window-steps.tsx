import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';

import { EventWindowField } from '@ks/features/map/components/EventWindowField';

// Picks "10" from a field that holds 5. It gives the `onChange` that the field calls.
export const pickTenFromFive = () => {
  const onChange = vi.fn();

  render(<EventWindowField onChange={onChange} value={5} />);
  fireEvent.click(screen.getByRole('radio', { name: '10' }));

  return onChange;
};
