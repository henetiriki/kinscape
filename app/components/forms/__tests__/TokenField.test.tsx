import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { TokenField } from '@ks/app/components/forms/TokenField';

const chips = () =>
  screen
    .getAllByRole('button')
    .map(button => button.getAttribute('aria-label'));

// EXP-03
it('removes a chip with its × and moves focus to the input', () => {
  const onChange = vi.fn();

  render(
    <TokenField
      defaultValues={['Rossouw', 'Naidoo']}
      label='Surname'
      onChange={onChange}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Remove Rossouw' }));

  expect(chips()).toEqual(['Remove Naidoo']);
  expect(screen.getByLabelText('Surname')).toHaveFocus();
  expect(onChange).toHaveBeenCalledWith(['Naidoo']);
});

it('adds the trimmed text on Enter, but not an empty or repeated one', () => {
  const onChange = vi.fn();

  render(
    <TokenField
      defaultValues={['Rossouw']}
      helper='Matches spelling variants too'
      label='Surname'
      onChange={onChange}
    />
  );

  const input = screen.getByLabelText('Surname') as HTMLInputElement;

  expect(input.getAttribute('aria-describedby')).toBe(
    screen.getByText('Matches spelling variants too').id
  );

  fireEvent.change(input, { target: { value: '  Van der Merwe ' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(chips()).toEqual(['Remove Rossouw', 'Remove Van der Merwe']);
  expect(input.value).toBe('');

  fireEvent.change(input, { target: { value: 'ROSSOUW' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(chips()).toHaveLength(2);
  expect(onChange).toHaveBeenCalledOnce();
});

it('removes the last chip on Backspace in an empty input only', () => {
  render(<TokenField defaultValues={['A', 'B']} label='Surname' />);

  const input = screen.getByLabelText('Surname') as HTMLInputElement;

  fireEvent.change(input, { target: { value: 'x' } });
  fireEvent.keyDown(input, { key: 'Backspace' });
  expect(chips()).toEqual(['Remove A', 'Remove B']);

  fireEvent.change(input, { target: { value: '' } });
  fireEvent.keyDown(input, { key: 'Backspace' });
  fireEvent.keyDown(input, { key: 'Backspace' });
  fireEvent.keyDown(input, { key: 'Backspace' });
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  fireEvent.keyDown(input, { key: 'a' });
});

it('shows the values it is given and only reports changes', () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <TokenField label='Surname' onChange={onChange} values={['A', 'B']} />
  );

  fireEvent.click(screen.getByRole('button', { name: 'Remove A' }));
  expect(onChange).toHaveBeenCalledWith(['B']);
  expect(chips()).toEqual(['Remove A', 'Remove B']);

  rerender(<TokenField label='Surname' onChange={onChange} values={[]} />);
  expect(screen.queryAllByRole('button')).toHaveLength(0);
});

// PPL-01
it('shows an error in place of the helper, with the error look and aria-invalid', () => {
  render(
    <TokenField
      error='Use at most 20 spellings.'
      helper='Up to 20.'
      label='Spelling variants'
    />
  );

  const input = screen.getByLabelText('Spelling variants');
  const message = screen.getByRole('alert');

  expect(message.textContent).toBe('Use at most 20 spellings.');
  expect(screen.queryByText('Up to 20.')).toBeNull();
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(input.getAttribute('aria-describedby')).toBe(message.id);
  expect(screen.getByRole('group').dataset.mark).toBe('error');
});

it('sets no aria-invalid without an error', () => {
  render(<TokenField label='Spelling variants' />);

  expect(
    screen.getByLabelText('Spelling variants').hasAttribute('aria-invalid')
  ).toBe(false);
});

it('disables the input and the ×, and shows a state and placeholder', () => {
  render(
    <TokenField
      defaultValues={['A']}
      disabled
      label='Surname'
      placeholder='Add a surname'
      state='focus'
    />
  );

  expect((screen.getByLabelText('Surname') as HTMLInputElement).disabled).toBe(
    true
  );
  expect(
    (screen.getByRole('button', { name: 'Remove A' }) as HTMLButtonElement)
      .disabled
  ).toBe(true);
  screen.getByPlaceholderText('Add a surname');
  expect(screen.getByRole('group').dataset.state).toBe('focus');
});

it('cancels the Enter key so that a form around the field is not submitted', () => {
  render(<TokenField label='Surname' />);

  const input = screen.getByLabelText('Surname');

  expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false);
  expect(fireEvent.keyDown(input, { key: 'a' })).toBe(true);
});

it('keeps the chips on a key other than Backspace in an empty input', () => {
  render(<TokenField defaultValues={['A', 'B']} label='Surname' />);

  fireEvent.keyDown(screen.getByLabelText('Surname'), { key: 'a' });
  expect(chips()).toEqual(['Remove A', 'Remove B']);
});

it('starts with no chips when given no default values', () => {
  render(<TokenField label='Surname' />);

  expect(screen.queryAllByRole('button')).toHaveLength(0);
});

it('links the helper by an id of its own', () => {
  render(<TokenField helper='Up to 20.' label='Surname' />);

  const id = screen.getByText('Up to 20.').id;

  expect(id).not.toBe('');
  expect(
    screen.getByLabelText('Surname').getAttribute('aria-describedby')
  ).toBe(id);
});

it('keeps the box and token class names on the group', () => {
  render(<TokenField label='Surname' />);

  // The stable names carry the box and token look in the CSS.
  expect(screen.getByRole('group').classList.contains('box')).toBe(true);
  expect(screen.getByRole('group').classList.contains('tokens')).toBe(true);
});

it('shows the error icon only with an error', () => {
  const { rerender } = render(<TokenField label='Surname' />);
  const icons = () =>
    screen.queryAllByRole('img', { hidden: true }).map(i => i.dataset.icon);

  expect(icons()).toEqual([]);
  rerender(<TokenField error='Too many.' label='Surname' />);
  expect(icons()).toEqual(['error']);
});
