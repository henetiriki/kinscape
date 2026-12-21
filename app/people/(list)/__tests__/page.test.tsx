import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@ks/app/people/__tests__/people-page-mocks';
import {
  addPerson,
  jar,
  seedAccounts,
  session,
  signInFirst,
} from '@ks/app/people/__tests__/people-page-setup';
import People from '@ks/app/people/(list)/page';

/** Two Accounts, each with a Tree and one Person; the cookie is the first Account's. */
const setup = async () => {
  const seed = await seedAccounts();
  const { a, b, store } = seed;

  await addPerson(store, a, {
    birth: 'ABT 1832',
    death: 'BET 1880 AND 1885',
    givenNames: 'Hendrik',
    notes: 'A private note',
    surname: 'Botha',
  });
  await addPerson(store, a, { givenNames: 'Anna', surname: 'Cloete' });
  await addPerson(store, b, { givenNames: 'Stranger', surname: 'Nel' });
  await signInFirst(seed);

  return { store };
};

const log = vi.hoisted(() => ({ error: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(log.error);
});

afterEach(() => {
  vi.mocked(console.error).mockRestore();
});

// PPL-01, NFR-09
describe('the People page', () => {
  it("lists the Viewer's Persons with short dates and no one else's", async () => {
    await setup();
    render(await People());

    expect(
      screen.getByRole('link', { name: /^Botha, Hendrik/ }).textContent
    ).toBe(
      'Botha, HendrikBorn about 1832, died between 1880 and 1885c. 1832 – 1880–1885Edit'
    );
    expect(screen.queryByText(/Stranger|Nel/)).toBeNull();
    expect(screen.queryByText(/private note/)).toBeNull();
  });

  it('shows the email initial in the Avatar', async () => {
    await setup();
    render(await People());

    expect(
      screen.getByRole('button', { name: 'Account menu' }).textContent
    ).toBe('A');
  });

  it('shows a question mark for a date the Person lacks', async () => {
    await setup();
    render(await People());

    expect(
      screen.getByRole('link', { name: /^Cloete, Anna/ }).textContent
    ).toBe('Cloete, AnnaBorn unknown? –Edit');
  });

  it('shows the load-failed state when the cookie opens no Tree', async () => {
    await setup();
    jar.get.mockReturnValue({ value: 'x'.repeat(43) });
    render(await People());

    expect(screen.getByRole('alert').textContent).toContain(
      "People didn't load"
    );
    expect(screen.queryByText('Botha, Hendrik')).toBeNull();
  });

  it('shows the load-failed state when the read throws', async () => {
    const { store } = await setup();

    vi.spyOn(store, 'listPersons').mockRejectedValue(new Error('down'));
    render(await People());

    expect(screen.getByRole('alert').textContent).toContain(
      "People didn't load"
    );
  });

  it('logs the name of a failed read, never its message', async () => {
    const { store } = await setup();

    vi.spyOn(store, 'listPersons').mockRejectedValue(
      new TypeError('Botha is down')
    );
    render(await People());

    expect(log.error).toHaveBeenCalledExactlyOnceWith(
      'People page failed:',
      'TypeError'
    );
  });

  it('logs "unknown" for a thrown value that is no Error', async () => {
    const { store } = await setup();

    vi.spyOn(store, 'listPersons').mockRejectedValue('Botha is down');
    render(await People());

    expect(log.error).toHaveBeenCalledExactlyOnceWith(
      'People page failed:',
      'unknown'
    );
  });

  it('shows the load-failed state, with no Avatar initial, when the session lookup throws', async () => {
    session.mockRejectedValue(new Error('store down'));
    render(await People());

    expect(screen.getByRole('alert').textContent).toContain(
      "People didn't load"
    );
    expect(
      screen.getByRole('button', { name: 'Account menu' }).textContent
    ).toBe('?');
    expect(log.error).toHaveBeenCalledExactlyOnceWith(
      'People page failed:',
      'Error'
    );
  });

  it('sends a visitor with no session to the sign-in page', async () => {
    session.mockRejectedValue(new Error('redirect:/sign-in'));

    await expect(People()).rejects.toThrow('redirect:/sign-in');
    expect(log.error).not.toHaveBeenCalled();
  });
});
