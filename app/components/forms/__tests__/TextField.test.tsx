import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { TextField } from '@ks/app/components/forms/TextField';
import { motion } from '@ks/design/tokens.generated.ts';

const css = readFileSync(
  join(process.cwd(), 'app/components/forms/TextField.module.css'),
  'utf8'
);

// NFR-05, NFR-06
it('reaches the input and the select over a 2px border, but not in a token field', () => {
  const rule = css.match(
    /(\.box:not\(\.tokens\):is\([^{]*?> :is\(\.input, \.select\)) \{([^}]*)\}/
  );

  expect(rule?.[2]).toContain(
    'margin-block: calc(-1 * var(--border-emphasis))'
  );
  expect(rule?.[1]).toContain(':focus-within');
  expect(rule?.[1]).toContain("[data-state='focus']");
  expect(rule?.[1]).toContain('[data-mark]');
  expect(rule?.[1]).toContain(":has(select)[data-state='active']");
});

// NFR-05
it('keeps an autofilled input from painting over the border that it reaches', () => {
  const rule = css.match(/\.input:-webkit-autofill \{([^}]*)\}/);

  expect(rule?.[1]).toContain(
    'transition: background-color 0s var(--motion-autofill-hold)'
  );
  expect(motion['autofill-hold']).toBe('600000s');
});

// NFR-06
it('names the input by its label and links the helper text', () => {
  render(<TextField helper='Where they lived.' label='Place' />);

  const input = screen.getByRole('textbox', { name: 'Place' });

  expect(input.getAttribute('aria-invalid')).toBeNull();
  expect(input.getAttribute('aria-describedby')).toBe(
    screen.getByText('Where they lived.').id
  );
  expect(screen.queryByRole('alert')).toBeNull();
});

it('names a field whose label is hidden', () => {
  render(<TextField hideLabel label='Search places' />);

  screen.getByRole('textbox', { name: 'Search places' });
  expect(screen.queryByText('Search places')).toBeNull();
});

it('shows an error in place of the helper text, with an icon and aria-invalid', () => {
  render(
    <TextField
      error='Add the rest of the address.'
      helper='Helper'
      label='Email'
    />
  );

  const input = screen.getByRole('textbox', { name: 'Email' });
  const alert = screen.getByRole('alert');

  expect(alert.textContent).toBe('Add the rest of the address.');
  expect(screen.queryByText('Helper')).toBeNull();
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(input.getAttribute('aria-describedby')).toBe(alert.id);
  expect(
    screen.getAllByRole('img', { hidden: true }).map(icon => icon.dataset.icon)
  ).toContain('error');
});

it('marks a field without a message of its own, and keeps the caller’s description', () => {
  render(
    <TextField aria-describedby='elsewhere' label='Date' mark='warning' />
  );

  const input = screen.getByRole('textbox', { name: 'Date' });

  expect(input.getAttribute('aria-describedby')).toBe('elsewhere');
  expect(input.getAttribute('aria-invalid')).toBeNull();
  expect(
    screen.getAllByRole('img', { hidden: true }).map(icon => icon.dataset.icon)
  ).toContain('warning');
});

it('takes a state for its component card and passes input props through', () => {
  render(
    <TextField date disabled label='Date' placeholder='1901' state='hover' />
  );

  expect(screen.getByTestId('field-box').dataset.state).toBe('hover');
  expect(
    (screen.getByRole('textbox', { name: 'Date' }) as HTMLInputElement).disabled
  ).toBe(true);
  screen.getByPlaceholderText('1901');
});

it('switches a password field between hidden and shown', () => {
  render(
    <TextField
      defaultValue='field-notes-1901'
      label='Password'
      type='password'
    />
  );

  const input = screen.getByLabelText('Password') as HTMLInputElement;

  expect(input.type).toBe('password');
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(input.type).toBe('text');
  fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
  expect(input.type).toBe('password');
});

it('starts a password shown when asked', () => {
  render(
    <TextField
      defaultShown
      defaultValue='field-notes-1901'
      label='Password'
      type='password'
    />
  );

  expect((screen.getByLabelText('Password') as HTMLInputElement).type).toBe(
    'text'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
  expect((screen.getByLabelText('Password') as HTMLInputElement).type).toBe(
    'password'
  );
});

it('disables the eye with the password field', () => {
  render(<TextField disabled label='Password' type='password' />);

  expect(
    (screen.getByRole('button', { name: 'Show password' }) as HTMLButtonElement)
      .disabled
  ).toBe(true);
});

it('takes an email type', () => {
  render(<TextField label='Email' size='l' type='email' />);

  expect((screen.getByLabelText('Email') as HTMLInputElement).type).toBe(
    'email'
  );
});

it('shows a search field with its icon and a hidden key hint', () => {
  render(<TextField hideLabel label='Search' shortcut='/' type='search' />);

  const input = screen.getByRole('searchbox', { name: 'Search' });

  expect(input.getAttribute('aria-keyshortcuts')).toBe('/');
  expect(
    screen.getAllByRole('img', { hidden: true }).map(icon => icon.dataset.icon)
  ).toContain('search');
  expect(screen.getByText('/').getAttribute('aria-hidden')).toBe('true');
});

it('shows no key hint on a search field without a shortcut', () => {
  const { container } = render(
    <TextField hideLabel label='Search' type='search' />
  );

  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the hint has no text without a shortcut; the test checks that no kbd exists
  expect(container.querySelector('kbd')).toBeNull();
});

it('focuses the field on its shortcut unless a text input has focus', () => {
  const { unmount } = render(
    <>
      <input aria-label='Other' />
      <TextField hideLabel label='Search' shortcut='/' type='search' />
    </>
  );

  const search = screen.getByRole('searchbox');

  fireEvent.keyDown(screen.getByLabelText('Other'), { key: '/' });
  fireEvent.keyDown(document.body, { key: 'a' });
  fireEvent.keyDown(document.body, { ctrlKey: true, key: '/' });
  fireEvent.keyDown(document.body, { altKey: true, key: '/' });
  fireEvent.keyDown(document.body, { key: '/', metaKey: true });
  expect(search).not.toHaveFocus();

  // A handled key is cancelled so the "/" is not typed into the field.
  expect(fireEvent.keyDown(document.body, { key: '/' })).toBe(false);
  expect(search).toHaveFocus();

  search.blur();
  fireEvent.keyDown(document, { key: '/' });
  expect(search).toHaveFocus();

  search.blur();
  unmount();
  fireEvent.keyDown(document.body, { key: '/' });
  expect(search).not.toHaveFocus();
});

// EXP-04
it('takes its shortcut from a slider, a radio button and a checkbox', () => {
  render(
    <>
      <input aria-label='Slider' type='range' />
      <input aria-label='Option' type='radio' />
      <input aria-label='Layer' type='checkbox' />
      <TextField hideLabel label='Search' shortcut='/' type='search' />
    </>
  );

  const search = screen.getByRole('searchbox');

  ['Slider', 'Option', 'Layer'].forEach(name => {
    search.blur();
    fireEvent.keyDown(screen.getByLabelText(name), { key: '/' });
    expect(search).toHaveFocus();
  });
});

// PPL-01
it('leaves the key uncancelled for a second field when its own is inert', () => {
  render(
    <>
      <div inert>
        <TextField hideLabel label='Hidden' shortcut='/' type='search' />
      </div>
      <TextField hideLabel label='Shown' shortcut='/' type='search' />
    </>
  );

  expect(fireEvent.keyDown(document.body, { key: '/' })).toBe(false);
  expect(screen.getByRole('searchbox', { name: 'Shown' })).toHaveFocus();
});

// NFR-06
it('wraps the input in a label box that adds no text to its name', () => {
  render(<TextField label='Place' />);

  const box = screen.getByTestId('field-box');

  expect(box.tagName).toBe('LABEL');
  expect(box.contains(screen.getByRole('textbox', { name: 'Place' }))).toBe(
    true
  );
  expect(box.textContent).toBe('');
});

// NFR-06
it('names a password input by its label, not by the eye button in its label box', () => {
  render(<TextField label='Password' type='password' />);

  expect(screen.getByTestId('field-box').tagName).toBe('LABEL');
  expect(screen.getByLabelText('Password').getAttribute('aria-label')).toBe(
    'Password'
  );
});

it('follows a changed shortcut and drops the old one', () => {
  const { rerender } = render(
    <TextField hideLabel label='Search' shortcut='/' type='search' />
  );

  rerender(<TextField hideLabel label='Search' shortcut='k' type='search' />);

  const search = screen.getByRole('searchbox');

  fireEvent.keyDown(document.body, { key: '/' });
  expect(search).not.toHaveFocus();
  fireEvent.keyDown(document.body, { key: 'k' });
  expect(search).toHaveFocus();
});

it('names a visibly labelled input by its label, not by aria-label', () => {
  render(<TextField label='Place' />);

  expect(
    screen.getByRole('textbox', { name: 'Place' }).hasAttribute('aria-label')
  ).toBe(false);
});

it('gives the input the type that it is asked for, as an attribute', () => {
  const { unmount } = render(<TextField label='Place' />);

  expect(screen.getByLabelText('Place').getAttribute('type')).toBe('text');
  unmount();
  render(<TextField defaultShown label='Password' type='password' />);
  expect(screen.getByLabelText('Password').getAttribute('type')).toBe('text');
  fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
  expect(screen.getByLabelText('Password').getAttribute('type')).toBe(
    'password'
  );
});

it('keeps the type of a field that is not a password, even with defaultShown', () => {
  render(<TextField defaultShown label='Email' type='email' />);

  expect(screen.getByLabelText('Email').getAttribute('type')).toBe('email');
});

it('shows the search look and icon only on a search field', () => {
  const { unmount } = render(
    <TextField hideLabel label='Search' type='search' />
  );

  expect(screen.getByTestId('field-box').dataset.type).toBe('search');
  unmount();
  render(<TextField label='Place' />);
  expect(screen.getByTestId('field-box').hasAttribute('data-type')).toBe(false);
  expect(screen.queryAllByRole('img', { hidden: true })).toHaveLength(0);
});

it('shows no key hint on a field that is not a search field', () => {
  render(<TextField label='Place' shortcut='/' />);

  expect(screen.queryByText('/')).toBeNull();
});

it('swaps the eye icon with the shown state of a password', () => {
  render(<TextField label='Password' type='password' />);

  const icons = () =>
    screen.getAllByRole('img', { hidden: true }).map(icon => icon.dataset.icon);

  expect(icons()).toEqual(['eye']);
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(icons()).toEqual(['eyeOff']);
});

it('draws the date look, and a fill look on request', () => {
  const { unmount } = render(<TextField date label='Date' />);
  const box = () => screen.getByTestId('field-box');

  // The CSS reads the date look from the stable class names. Only a class assertion fails when a mutant empties them.
  expect(box().classList.contains('box')).toBe(true);
  expect(box().classList.contains('date')).toBe(true);
  expect(box().hasAttribute('data-fill')).toBe(false);
  unmount();

  const view = render(<TextField date='fill' label='Date' />);

  expect(box().dataset.fill).toBe('true');
  view.unmount();

  render(<TextField label='Date' />);
  expect(box().classList.contains('date')).toBe(false);
  expect(box().hasAttribute('data-fill')).toBe(false);
});

it('tones an error message as an error', () => {
  render(<TextField error='Add the rest.' label='Email' />);

  // The tone only changes the stable `error` class of the message.
  expect(screen.getByRole('alert').classList.contains('error')).toBe(true);
});
