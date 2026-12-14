import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { PlaceNameRow } from '@ks/features/people/components/PlaceNameRow';

// EXP-04
const ROW = { from: '1820', name: 'Port Elizabeth', to: '2021' };

const setup = (props: Partial<Parameters<typeof PlaceNameRow>[0]> = {}) => {
  const onChange = vi.fn();
  const onRemove = vi.fn();

  render(
    <PlaceNameRow
      onChange={onChange}
      onRemove={onRemove}
      row={ROW}
      {...props}
    />
  );

  return { onChange, onRemove };
};

it('shows the name, From and To of the row', () => {
  setup();

  expect(screen.getByLabelText('Name')).toHaveProperty(
    'value',
    'Port Elizabeth'
  );
  expect(screen.getByLabelText('From')).toHaveProperty('value', '1820');
  expect(screen.getByLabelText('To')).toHaveProperty('value', '2021');
});

it('gives the row with the typed name, From or To', () => {
  const { onChange } = setup();

  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Gqeberha' },
  });
  expect(onChange).toHaveBeenLastCalledWith({ ...ROW, name: 'Gqeberha' });
  fireEvent.input(screen.getByLabelText('From'), {
    target: { value: '1850' },
  });
  expect(onChange).toHaveBeenLastCalledWith({ ...ROW, from: '1850' });
  fireEvent.input(screen.getByLabelText('To'), { target: { value: '1900' } });
  expect(onChange).toHaveBeenLastCalledWith({ ...ROW, to: '1900' });
});

it('names its remove button after the name, or "Remove name" with no name', () => {
  const { onRemove } = setup();

  fireEvent.click(
    screen.getByRole('button', { name: 'Remove Port Elizabeth' })
  );
  expect(onRemove).toHaveBeenCalledTimes(1);
});

it('names the remove button of an empty row "Remove name"', () => {
  setup({ row: { from: '', name: '  ', to: '' } });

  expect(screen.getByRole('button', { name: 'Remove name' })).toBeVisible();
});

it('shows the error of each field', () => {
  setup({
    errors: {
      from: 'From problem',
      name: 'Enter a name.',
      to: 'To problem',
    },
  });

  expect(screen.getByText('Enter a name.')).toBeVisible();
  expect(screen.getByText('From problem')).toBeVisible();
  expect(screen.getByText('To problem')).toBeVisible();
});

it('shows the new dates of the row when the count of checks changes', () => {
  const props = { onChange: vi.fn(), onRemove: vi.fn() };
  const { rerender } = render(<PlaceNameRow {...props} checks={0} row={ROW} />);

  rerender(
    <PlaceNameRow
      {...props}
      checks={1}
      row={{ ...ROW, from: '1900', to: '1950' }}
    />
  );

  expect(screen.getByLabelText('From')).toHaveProperty('value', '1900');
  expect(screen.getByLabelText('To')).toHaveProperty('value', '1950');
});
