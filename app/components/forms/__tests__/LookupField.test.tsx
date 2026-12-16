import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { LookupField } from '@ks/app/components/forms/LookupField';

it('names the input by its label and calls onLookUp on a press', () => {
  const onLookUp = vi.fn();

  render(<LookupField label='Address' onLookUp={onLookUp} />);
  screen.getByRole('textbox', { name: 'Address' });
  fireEvent.click(screen.getByRole('button', { name: 'Look up' }));

  expect(onLookUp).toHaveBeenCalledOnce();
});

it('disables the button with lookUpDisabled', () => {
  render(<LookupField label='Address' lookUpDisabled onLookUp={vi.fn()} />);

  expect(
    (screen.getByRole('button', { name: 'Look up' }) as HTMLButtonElement)
      .disabled
  ).toBe(true);
});

it('shows the busy text and the children under the row', () => {
  render(
    <LookupField busy label='Address' onLookUp={vi.fn()}>
      <p>Under the row</p>
    </LookupField>
  );

  expect(
    (screen.getByRole('button', { name: /Looking up/ }) as HTMLButtonElement)
      .disabled
  ).toBe(true);
  screen.getByText('Under the row');
});
