import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { EventWindowField } from '@ks/features/map/components/EventWindowField';

// EXP-01
it('shows the label, the line, five options and the unit, with the value selected', () => {
  render(<EventWindowField onChange={vi.fn()} value={5} />);

  screen.getByText('Event window');
  screen.getByText(
    'Years before and after a birth, death or other point event'
  );
  screen.getByText('yrs');

  const radios = screen.getAllByRole('radio') as HTMLInputElement[];

  expect(radios.map(radio => radio.value)).toEqual(['0', '1', '5', '10', '25']);
  expect(radios.filter(radio => radio.checked).map(r => r.value)).toEqual([
    '5',
  ]);
});

it('names the radio group "Event window"', () => {
  render(<EventWindowField onChange={vi.fn()} value={0} />);
  expect(screen.getByRole('radiogroup', { name: 'Event window' }).tagName).toBe(
    'DIV'
  );
});

it('reports the picked option as a number', () => {
  const onChange = vi.fn();

  render(<EventWindowField onChange={onChange} value={5} />);
  fireEvent.click(screen.getByRole('radio', { name: '10' }));
  expect(onChange).toHaveBeenCalledWith(10);
});
