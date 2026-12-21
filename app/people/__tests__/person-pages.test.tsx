import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@ks/app/people/__tests__/people-page-mocks';
import { phoneViewport } from '@ks/__tests__/phone-viewport';
import {
  addPerson,
  jar,
  seedAccounts,
  session,
  signInFirst,
} from '@ks/app/people/__tests__/people-page-setup';
import EditPerson, { viewport as editViewport } from '@ks/app/people/[id]/page';
import PeopleLayout from '@ks/app/people/layout';
import NewPerson, { viewport as newViewport } from '@ks/app/people/new/page';
import { QueryProvider } from '@ks/app/QueryProvider';

const MINE = '01900000-0000-7000-8000-0000000000a1';
const OTHERS = '01900000-0000-7000-8000-0000000000b1';

/** Two Accounts, each with a Tree and one Person; the cookie is the first Account's. */
const setup = async () => {
  const seed = await seedAccounts();

  await addPerson(seed.store, seed.a, {
    givenNames: 'Hendrik',
    id: MINE,
    surname: 'Botha',
  });
  await addPerson(seed.store, seed.b, {
    givenNames: 'Stranger',
    id: OTHERS,
    surname: 'Nel',
  });
  await signInFirst(seed);
};

const edit = async (id: string) =>
  render(
    <QueryProvider>
      {await EditPerson({ params: Promise.resolve({ id }) })}
    </QueryProvider>
  );

beforeEach(() => {
  vi.clearAllMocks();
});

// PPL-01
describe('/people/new', () => {
  it('shows the empty form, with the Avatar initial from the email', async () => {
    await setup();
    render(<QueryProvider>{await NewPerson()}</QueryProvider>);

    screen.getByRole('heading', { level: 1, name: 'Add a person' });
    expect(
      screen.getByRole('button', { name: 'Account menu' }).textContent
    ).toBe('A');
  });

  it('covers the whole screen, for the safe area', () => {
    expect(newViewport).toEqual({ viewportFit: 'cover' });
  });
});

// PPL-01
describe('/people/{id}', () => {
  it('shows the Person in the form', async () => {
    await setup();
    await edit(MINE);

    screen.getByRole('heading', { level: 1, name: 'Edit Hendrik Botha' });
    expect((screen.getByLabelText('Surname') as HTMLInputElement).value).toBe(
      'Botha'
    );
  });

  it.each([
    ['no Person', '01900000-0000-7000-8000-0000000000c1'],
    ["a Person in another Account's Tree", OTHERS],
    ['an id that is no UUID', 'nope'],
  ])('shows the not-found state for %s', async (_what, id) => {
    await setup();
    await edit(id);

    screen.getByText('Person not found');
    expect(screen.queryByText(/Stranger|Nel/)).toBeNull();
  });

  it('shows the not-found state when the cookie opens no Tree', async () => {
    await setup();
    jar.get.mockReturnValue({ value: 'x'.repeat(43) });
    await edit(MINE);

    expect(screen.getByText('Person not found')).toBeVisible();
  });

  it('covers the whole screen, for the safe area', () => {
    expect(editViewport).toEqual({ viewportFit: 'cover' });
  });
});

// PPL-01
describe('the layout', () => {
  it('renders its page for a signed-in Account', async () => {
    await setup();
    render(
      await PeopleLayout({
        children: <p>The page</p>,
      })
    );

    expect(screen.getByText('The page')).toBeVisible();
  });

  // NFR-03
  it('sends a visitor with no session to the sign-in page before it renders', async () => {
    session.mockRejectedValueOnce(new Error('redirect:/sign-in'));

    await expect(PeopleLayout({ children: <p>The page</p> })).rejects.toThrow(
      'redirect:/sign-in'
    );
  });

  // NFR-03
  it('renders its page when the session lookup fails, so the page shows its own state', async () => {
    session.mockRejectedValueOnce(new Error('store down'));

    render(await PeopleLayout({ children: <p>The page</p> }));

    expect(screen.getByText('The page')).toBeVisible();
  });
});

// NFR-05
describe('on a phone', () => {
  phoneViewport();

  it('/people/new shows the notice and no form', async () => {
    await setup();
    render(await NewPerson());

    expect(screen.getByRole('status').textContent).toContain(
      'Edit people on a computer'
    );
    expect(screen.queryByLabelText('Surname')).toBeNull();
  });

  it('/people/{id} shows the notice and no form', async () => {
    await setup();
    await edit(MINE);

    expect(screen.getByRole('status').textContent).toContain(
      'Edit people on a computer'
    );
    expect(screen.queryByLabelText('Surname')).toBeNull();
  });
});
