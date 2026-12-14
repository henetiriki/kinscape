import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { CheckboxField } from '@ks/app/components/forms/CheckboxField';

// NFR-06
it('describes the checkbox by its description, which is not a live region', () => {
  render(
    <CheckboxField
      description='Only people born before 1920.'
      label='Deceased'
    />
  );

  const box = screen.getByRole('checkbox', { name: 'Deceased' });
  const description = screen.getByText('Only people born before 1920.');

  expect(box.getAttribute('aria-describedby')).toBe(description.id);
  expect(description.getAttribute('aria-live')).toBeNull();
  expect(description.getAttribute('role')).toBeNull();
});

it('toggles on a click of the label text', () => {
  render(<CheckboxField label='Deceased' />);

  const box = screen.getByRole('checkbox') as HTMLInputElement;

  expect(box.getAttribute('aria-describedby')).toBeNull();
  fireEvent.click(screen.getByText('Deceased'));
  expect(box.checked).toBe(true);
});

it('can be disabled and shows a state', () => {
  render(<CheckboxField disabled label='Deceased' state='hover' />);

  const box = screen.getByRole('checkbox') as HTMLInputElement;

  expect(box.disabled).toBe(true);
  expect(box.dataset.state).toBe('hover');
});

it('draws the plain sign-in form, still named by its label', () => {
  render(<CheckboxField label='Keep me signed in on this device' plain />);

  const box = screen.getByRole('checkbox', {
    name: 'Keep me signed in on this device',
  });
  const row = screen.getByTestId('field-row');

  expect(row.contains(box)).toBe(true);
  expect(row.dataset.plain).toBe('true');
});

it('marks the row of a disabled checkbox only', () => {
  const { unmount } = render(<CheckboxField disabled label='Deceased' />);

  expect(screen.getByTestId('field-row').dataset.disabled).toBe('true');
  unmount();
  render(<CheckboxField label='Deceased' />);
  expect(screen.getByTestId('field-row').hasAttribute('data-disabled')).toBe(
    false
  );
});

it('does not mark the row as plain unless asked', () => {
  render(<CheckboxField label='Deceased' />);

  expect(screen.getByTestId('field-row').hasAttribute('data-plain')).toBe(
    false
  );
});
