import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import ConflictPage, {
  metadata as conflict,
} from '@ks/app/screens/place-names/conflict/page';
import EmptyPage, {
  metadata as empty,
} from '@ks/app/screens/place-names/empty/page';
import ErrorsPage, {
  metadata as errors,
} from '@ks/app/screens/place-names/errors/page';
import LeavePage, {
  metadata as leave,
} from '@ks/app/screens/place-names/leave/page';
import Page, { metadata } from '@ks/app/screens/place-names/page';
import SaveFailedPage, {
  metadata as saveFailed,
} from '@ks/app/screens/place-names/save-failed/page';

vi.mock('@ks/server/auth/current.mts', () => ({ requireDevPage: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

const desktop = window.matchMedia;

afterEach(() => {
  window.matchMedia = desktop;
});

const show = async (page: typeof Page) => render(await page());
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { hidden: true, name }));
const names = () =>
  screen
    .getAllByLabelText('Name')
    .map(input => (input as HTMLInputElement).value);

// EXP-04. Data is synthetic.
it('shows the two names of Port Elizabeth in the dialog over the map on 1950', async () => {
  await show(Page);

  expect(names()).toEqual(['Port Elizabeth', 'Gqeberha']);
  screen.getByRole('heading', { hidden: true, name: 'Place names' });
  expect(
    (
      screen.getByRole('textbox', {
        hidden: true,
        name: 'Date shown',
      }) as HTMLInputElement
    ).value
  ).toBe('1950');
});

it('shows one empty row, and the popup of the unnamed Place behind it, on a desktop', async () => {
  await show(EmptyPage as typeof Page);

  expect(names()).toEqual(['']);
  expect(
    screen.getByRole('button', { hidden: true, name: 'Name this place' })
      .tagName
  ).toBe('BUTTON');
});

it('shows only the dialog for a Place with no name on a phone', async () => {
  window.matchMedia = (() => ({
    addEventListener: () => {},
    matches: true,
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  await show(EmptyPage as typeof Page);

  expect(names()).toEqual(['']);
  expect(
    screen.queryByRole('button', { hidden: true, name: 'Name this place' })
  ).toBeNull();
});

it('marks the empty name and the To before the From when Save is pressed', async () => {
  await show(ErrorsPage as typeof Page);
  press('Save');

  expect(screen.getByText('Enter a name.')).toBeVisible();
  expect(
    screen.getByText('Enter a To date after the From date.')
  ).toBeVisible();
});

it('keeps Save disabled while the save never answers', async () => {
  await show(Page);
  press('Save');

  const busy = await screen.findByRole('button', {
    hidden: true,
    name: 'Saving…',
  });

  expect(busy).toHaveProperty('disabled', true);
  expect(
    within(busy).getByRole('img', { hidden: true }).getAttribute('data-icon')
  ).toBe('spinner');
});

it('shows the failed save, with the rows kept, when the stand-in save fails', async () => {
  await show(SaveFailedPage as typeof Page);
  press('Save');

  expect(await screen.findByText("Couldn't save the names")).toBeVisible();
  expect(names()).toEqual(['Port Elizabeth', 'Gqeberha']);
});

it('shows the conflict, and Reload takes the rows away for a Place with no saved name', async () => {
  await show(ConflictPage as typeof Page);
  press('Save');
  await screen.findByText('These names changed while you were editing');
  press('Reload');

  await vi.waitFor(() =>
    expect(screen.queryAllByLabelText('Name')).toEqual([])
  );
});

it('asks the leave question when a row is added and Cancel is pressed', async () => {
  await show(LeavePage as typeof Page);
  press('Add a name');
  press('Cancel');

  expect(
    screen.getByRole('button', { hidden: true, name: 'Keep editing' })
  ).toBeVisible();
});

it('closes the dialog of an unchanged form on Cancel with no question', async () => {
  await show(Page);
  press('Cancel');

  expect(screen.queryByRole('button', { name: 'Keep editing' })).toBeNull();
});

it('titles each page', () => {
  expect([
    metadata.title,
    empty.title,
    errors.title,
    saveFailed.title,
    leave.title,
    conflict.title,
  ]).toEqual([
    'Place names',
    'Place names, no name yet',
    'Place names, errors',
    'Place names, save failed',
    'Place names, leave',
    'Place names, conflict',
  ]);
});
