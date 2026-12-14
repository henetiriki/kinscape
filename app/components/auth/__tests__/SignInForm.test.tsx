import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SignInState } from '@ks/app/components/auth/types';

import { SignInForm } from '@ks/app/components/auth/SignInForm';

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const submit = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

const field = (label: string) =>
  screen.getByLabelText(label) as HTMLInputElement;

// NFR-03
describe('SignInForm', () => {
  it('shows the title, the lede, both fields and no-sign-up', () => {
    render(<SignInForm action={async () => undefined} />);

    screen.getByRole('heading', { name: 'Sign in' });
    screen.getByText('Your tree is private. Sign in to open the map.');
    expect(field('Email').getAttribute('autocomplete')).toBe('username');
    expect(field('Password').getAttribute('autocomplete')).toBe(
      'current-password'
    );
    screen.getByText(/There's no sign-up/);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('sends the typed details and the return-to address to the action', async () => {
    const action = vi.fn(async (): Promise<SignInState> => undefined);

    render(<SignInForm action={action} returnTo='/screens/add-pin' />);
    type('Email', 'researcher@example.com');
    type('Password', 'example-password');
    submit();
    await waitFor(() => expect(action).toHaveBeenCalled());

    const data = (
      action.mock.calls[0] as unknown as [SignInState, FormData]
    )[1];

    expect(data.get('email')).toBe('researcher@example.com');
    expect(data.get('password')).toBe('example-password');
    expect(data.get('returnTo')).toBe('/screens/add-pin');
  });

  it('sends no return-to address when it has none', async () => {
    const action = vi.fn(async (): Promise<SignInState> => undefined);

    render(<SignInForm action={action} />);
    type('Email', 'a@example.com');
    type('Password', 'x');
    submit();
    await waitFor(() => expect(action).toHaveBeenCalled());

    expect(
      (action.mock.calls[0] as unknown as [SignInState, FormData])[1].has(
        'returnTo'
      )
    ).toBe(false);
  });

  it('shows the wrong-details error, keeps the email and empties the password', async () => {
    render(<SignInForm action={async () => 'refused'} />);
    type('Email', 'researcher@example.com');
    type('Password', 'wrong');
    submit();
    await screen.findByRole('alert');

    expect(screen.getByRole('alert').textContent).toContain(
      "That email and password don't match."
    );
    expect(field('Email').value).toBe('researcher@example.com');
    expect(field('Password').value).toBe('');
    expect(field('Email').getAttribute('aria-invalid')).toBe('true');
    expect(field('Password').getAttribute('aria-invalid')).toBe('true');
    screen.getByText('Password cleared after a failed attempt.');
  });

  it('marks empty fields instead of using browser validation, and does not call the action', async () => {
    const action = vi.fn(async (): Promise<SignInState> => undefined);

    render(<SignInForm action={action} />);

    expect(
      screen.getByRole<HTMLFormElement>('form', { name: 'Sign in' }).noValidate
    ).toBe(true);

    submit();
    await screen.findByText('Enter your email.');

    expect(action).not.toHaveBeenCalled();
    screen.getByText('Enter your email.');
    screen.getByText('Enter your password.');
    expect(field('Email').getAttribute('aria-invalid')).toBe('true');
    expect(field('Password').getAttribute('aria-invalid')).toBe('true');

    type('Email', 'a@example.com');

    expect(screen.queryByText('Enter your email.')).toBeNull();
    screen.getByText('Enter your password.');

    type('Password', 'x');

    expect(screen.queryByText('Enter your password.')).toBeNull();
  });

  it('is the desktop form when the viewport is not a phone', () => {
    render(<SignInForm action={async () => undefined} />);

    expect(
      screen.getByRole('form', { name: 'Sign in' }).getAttribute('data-form')
    ).toBe('desktop');
  });

  it('marks only the email when the password is filled, and does not call the action', async () => {
    const action = vi.fn(async (): Promise<SignInState> => undefined);

    render(<SignInForm action={action} />);
    type('Password', 'x');
    submit();
    await screen.findByText('Enter your email.');

    expect(action).not.toHaveBeenCalled();
    expect(screen.queryByText('Enter your password.')).toBeNull();
  });

  it('marks only the password when the email is filled, and does not call the action', async () => {
    const action = vi.fn(async (): Promise<SignInState> => undefined);

    render(<SignInForm action={action} />);
    type('Email', 'a@example.com');
    submit();
    await screen.findByText('Enter your password.');

    expect(action).not.toHaveBeenCalled();
    expect(screen.queryByText('Enter your email.')).toBeNull();
  });

  it('treats an email of only spaces as empty', async () => {
    const action = vi.fn(async (): Promise<SignInState> => undefined);

    render(<SignInForm action={action} />);
    type('Email', '   ');
    type('Password', 'x');
    submit();
    await screen.findByText('Enter your email.');

    expect(action).not.toHaveBeenCalled();
  });

  it('keeps the email error when only the password is typed', async () => {
    render(<SignInForm action={async () => undefined} />);
    submit();
    await screen.findByText('Enter your email.');
    type('Password', 'x');

    expect(screen.queryByText('Enter your password.')).toBeNull();
    screen.getByText('Enter your email.');
  });

  it("shows the can't-sign-in state and keeps both fields", async () => {
    render(<SignInForm action={async () => 'unavailable'} />);
    type('Email', 'researcher@example.com');
    type('Password', 'example-password');
    submit();
    await screen.findByRole('alert');

    expect(screen.getByRole('alert').textContent).toContain(
      "KinScape can't sign you in right now."
    );
    expect(field('Email').value).toBe('researcher@example.com');
    expect(field('Password').value).toBe('example-password');
    expect(field('Email').getAttribute('aria-invalid')).toBeNull();
  });

  it('disables the button while the action runs', async () => {
    let finish: (state: SignInState) => void = () => {};
    const action = () =>
      new Promise<SignInState>(resolve => {
        finish = resolve;
      });

    render(<SignInForm action={action} />);
    type('Email', 'a@example.com');
    type('Password', 'x');
    submit();
    const busy = await screen.findByRole('button', { name: 'Signing in…' });

    expect(busy.hasAttribute('disabled')).toBe(true);
    expect(
      within(busy).getByRole('img', { hidden: true }).getAttribute('data-icon')
    ).toBe('spinner');

    await act(async () => finish(undefined));

    expect(
      screen.getByRole('button', { name: 'Sign in' }).hasAttribute('disabled')
    ).toBe(false);
  });
});

describe('on a phone', () => {
  const desktop = window.matchMedia;

  beforeEach(() => {
    window.matchMedia = (() => ({
      addEventListener: () => {},
      matches: true,
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
  });

  afterEach(() => {
    window.matchMedia = desktop;
  });

  // NFR-05
  it('is the phone form with the phone title', () => {
    render(<SignInForm action={async () => undefined} />);

    expect(
      screen.getByRole('form', { name: 'Sign in' }).getAttribute('data-form')
    ).toBe('phone');
    screen.getByRole('heading', { name: 'Sign in' });
  });
});
