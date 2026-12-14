import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SaveResult } from '@ks/features/people/components/types.ts';
import type { PersonView } from '@ks/lib/domain/persons/types.ts';

import { QueryProvider } from '@ks/app/QueryProvider';
import { PeopleReader } from '@ks/features/people/__tests__/readers';
import { PersonForm } from '@ks/features/people/components/PersonForm';
import { SavedToast } from '@ks/features/people/components/SavedToast';
import { parseFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { parsePersonId } from '@ks/lib/domain/ids/ids.mts';

const nav = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => nav }));

const ID = '01900000-0000-7000-8000-0000000000a1';

const fetchStub = vi.fn(async () => Response.json([]));

const date = (text: string) => {
  const parsed = parseFuzzyDate(text);

  return parsed.ok ? parsed.value : undefined;
};

const saved: PersonView = {
  birth: date('ABT 1856'),
  death: date('14 MAR 1930'),
  deceased: true,
  givenNames: 'Maria Magdalena',
  id: parsePersonId(ID)!,
  living: false,
  maidenName: 'Rossouw',
  notes: 'A note.',
  sex: 'F',
  surname: 'du Toit',
  variants: ['Du Toit', 'Dutoit'],
  version: 3,
};

const ok = (person: PersonView = saved): SaveResult => ({
  ok: true,
  value: person,
});

const open = (
  props: Partial<Parameters<typeof PersonForm>[0]> = {},
  stub: SaveResult = ok()
) => {
  const create = vi.fn(() => Promise.resolve(stub));
  const update = vi.fn(() => Promise.resolve(stub));

  render(
    <QueryProvider>
      <PeopleReader name='map' />
      <SavedToast>
        <PersonForm
          create={create}
          email='a@example.test'
          initial='A'
          onSignOut={() => Promise.resolve()}
          update={update}
          {...props}
        />
      </SavedToast>
    </QueryProvider>
  );

  return { create, update };
};

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const save = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

const fill = () => {
  type('Given names', 'Ana');
  type('Surname', 'Smit');
};

beforeEach(() => {
  nav.push.mockClear();
  nav.refresh.mockClear();
  fetchStub.mockClear();
  vi.stubGlobal('fetch', fetchStub);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// PPL-01
it('shows "Saving…" with a spinner while the save runs', async () => {
  let finish: (result: SaveResult) => void = () => {};

  open({
    create: () =>
      new Promise<SaveResult>(resolve => {
        finish = resolve;
      }),
  });
  fill();
  save();

  const busy = await screen.findByRole('button', { name: 'Saving…' });

  expect(busy).toHaveProperty('disabled', true);
  expect(busy.getAttribute('aria-busy')).toBe('true');
  expect(
    within(busy).getByRole('img', { hidden: true }).getAttribute('data-icon')
  ).toBe('spinner');
  finish(ok());
  await waitFor(() => expect(nav.push).toHaveBeenCalled());
});

// PPL-01
describe('a new Person', () => {
  it('shows the title, the hint, the helpers and Unknown', () => {
    open();

    screen.getByRole('heading', { level: 1, name: 'Add a person' });
    screen.getByText(
      'Given names and surname are required. Everything else can wait.'
    );
    screen.getByText('Surname at birth, if it changed.');
    screen.getByText('For example 1850, ABT 1850 or BET 1850 AND 1855.');
    screen.getByText("Leave it empty if you don't know.");
    screen.getByText(
      'Other spellings in the records, up to 20. Press Enter after each.'
    );
    // PPL-02
    expect(screen.queryByRole('link', { name: 'Relationships' })).toBeNull();
    expect((screen.getByLabelText('Sex') as HTMLSelectElement).value).toBe('U');
    expect(
      screen
        .getAllByRole('textbox')
        .filter(box => box.getAttribute('aria-required') === 'true')
        .map(box => box.id)
    ).toHaveLength(2);
  });

  it('starts with empty text fields and an unticked Deceased', () => {
    open();

    for (const label of ['Given names', 'Surname', 'Maiden name', 'Notes']) {
      expect(
        (screen.getByLabelText(label) as HTMLInputElement | HTMLTextAreaElement)
          .value
      ).toBe('');
    }
    expect(
      (screen.getByLabelText('Deceased') as HTMLInputElement).checked
    ).toBe(false);
  });

  it('creates with the typed values, tells the toast and goes to the list', async () => {
    const { create, update } = open();

    fill();
    type('Maiden name', 'Botha');
    type('Sex', 'F');
    fireEvent.input(screen.getByLabelText('Birth'), {
      target: { value: 'ABT 1850' },
    });
    type('Notes', 'Note');
    fireEvent.change(screen.getByLabelText('Spelling variants'), {
      target: { value: 'Smith' },
    });
    fireEvent.keyDown(screen.getByLabelText('Spelling variants'), {
      key: 'Enter',
    });
    save();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/people'));

    expect(update).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith({
      birth: 'ABT 1850',
      death: '',
      deceased: false,
      givenNames: 'Ana',
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      maidenName: 'Botha',
      notes: 'Note',
      sex: 'F',
      surname: 'Smit',
      variants: ['Smith'],
    });
    expect(nav.push).toHaveBeenCalledWith('/people');
    expect(screen.getByRole('status').textContent).toBe(
      'Saved Maria Magdalena du Toit.'
    );
  });

  // EXP-03
  it('asks for the Persons again after a save that succeeds', async () => {
    open();
    await waitFor(() => expect(fetchStub).toHaveBeenCalledTimes(1));

    fill();
    save();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/people'));

    await waitFor(() => expect(fetchStub).toHaveBeenCalledTimes(2));
  });

  // EXP-03
  it('does not ask again after a save that fails', async () => {
    open({}, { error: 'conflict', ok: false });
    await waitFor(() => expect(fetchStub).toHaveBeenCalledTimes(1));

    fill();
    save();
    await screen.findByText(/changed/i);

    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('repeats the same id when Try again sends the create again', async () => {
    const sent: string[] = [];
    const create = vi.fn((input: unknown): Promise<SaveResult> => {
      sent.push((input as { id: string }).id);

      return sent.length === 1
        ? Promise.reject(new Error('offline'))
        : Promise.resolve(ok());
    });

    open({ create });
    fill();
    save();
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/people'));

    expect(sent).toHaveLength(2);
    expect(sent[1]).toBe(sent[0]);
    expect(nav.push).toHaveBeenCalledWith('/people');
  });
});

// PPL-01
describe('validation', () => {
  it('shows a name error on leaving an edited field, not an untouched one', () => {
    open();

    fireEvent.blur(screen.getByLabelText('Given names'));
    expect(screen.queryByText('Enter the given names.')).toBeNull();

    type('Given names', 'A');
    type('Given names', '  ');
    fireEvent.blur(screen.getByLabelText('Given names'));
    screen.getByText('Enter the given names.');
    expect(
      screen.getByLabelText('Given names').getAttribute('aria-invalid')
    ).toBe('true');

    type('Given names', 'Ana');
    expect(screen.queryByText('Enter the given names.')).toBeNull();
  });

  it('keeps a name without an error when it has text on blur', () => {
    open();
    type('Surname', 'Smit');
    fireEvent.blur(screen.getByLabelText('Surname'));

    expect(screen.queryByText('Enter the surname.')).toBeNull();
  });

  it('saves nothing for blank names, and the alert counts the errors', async () => {
    const { create } = open();

    save();
    await screen.findByText('2 fields need fixing');

    expect(create).not.toHaveBeenCalled();
    screen.getByText('Enter the given names.');
    screen.getByText('Enter the surname.');
    screen.getByText('2 fields need fixing');
    screen.getByText('Nothing was saved. Each problem is marked at its field.');
  });

  it('says "1 field needs fixing" for one error', async () => {
    open();
    type('Given names', 'Ana');
    save();
    expect(await screen.findByText('1 field needs fixing')).toBeVisible();
  });

  it('saves nothing for a birth of 31 FEB 1850 and shows its message', async () => {
    const { create } = open();

    fill();
    fireEvent.input(screen.getByLabelText('Birth'), {
      target: { value: '31 FEB 1850' },
    });
    fireEvent.blur(screen.getByLabelText('Birth'));
    save();
    await screen.findByText('1 field needs fixing');

    expect(create).not.toHaveBeenCalled();
    expect(screen.getAllByText('February 1850 has 28 days.')).toHaveLength(1);
    screen.getByText('1 field needs fixing');
  });

  it('shows the message of a bad birth that never lost focus when Save checks it', async () => {
    const { create } = open();

    fill();
    fireEvent.input(screen.getByLabelText('Birth'), {
      target: { value: '31 FEB 1850' },
    });
    save();
    await screen.findByText('1 field needs fixing');

    expect(create).not.toHaveBeenCalled();
    expect(screen.getAllByText('February 1850 has 28 days.')).toHaveLength(1);
    expect(screen.getByLabelText('Birth').getAttribute('aria-invalid')).toBe(
      'true'
    );
  });

  it('shows the message of a bad death that never lost focus when Save checks it', async () => {
    const { create } = open();

    fill();
    fireEvent.input(screen.getByLabelText('Death'), {
      target: { value: '31 FEB 1850' },
    });
    save();
    await screen.findByText('1 field needs fixing');

    expect(create).not.toHaveBeenCalled();
    expect(screen.getAllByText('February 1850 has 28 days.')).toHaveLength(1);
    expect(screen.getByLabelText('Death').getAttribute('aria-invalid')).toBe(
      'true'
    );
  });

  it('shows 21 spelling variants as an error with aria-invalid', async () => {
    const { update } = open({
      person: {
        ...saved,
        variants: Array.from({ length: 21 }, (_, i) => `v${i}`),
      },
    });

    save();
    await screen.findByText('1 field needs fixing');

    expect(update).not.toHaveBeenCalled();
    screen.getByText('Use at most 20 spellings.');
    expect(
      screen.getByLabelText('Spelling variants').getAttribute('aria-invalid')
    ).toBe('true');
  });
});

// PPL-01
describe('Deceased', () => {
  it('is ticked and disabled while the death has text', () => {
    open();

    const box = screen.getByLabelText('Deceased') as HTMLInputElement;

    expect(box.checked).toBe(false);
    screen.getByText("Tick if this person has died but the date isn't known.");

    fireEvent.input(screen.getByLabelText('Death'), {
      target: { value: '1930' },
    });
    expect(box.checked).toBe(true);
    expect(box.disabled).toBe(true);
    screen.getByText('Ticked because a death date is entered.');

    fireEvent.input(screen.getByLabelText('Death'), { target: { value: '' } });
    expect(box.checked).toBe(false);
    expect(box.disabled).toBe(false);
  });

  it('starts ticked and enabled for a saved Person who has no death date', () => {
    open({ person: { ...saved, death: undefined, deceased: true } });

    const box = screen.getByLabelText('Deceased') as HTMLInputElement;

    expect(box.checked).toBe(true);
    expect(box.disabled).toBe(false);
  });

  it('saves a box the user ticked', async () => {
    const { create } = open();

    fill();
    fireEvent.click(screen.getByLabelText('Deceased'));
    save();
    await waitFor(() => expect(create).toHaveBeenCalled());

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ deceased: true })
    );
  });
});

// PPL-01
describe('an existing Person', () => {
  it('shows the title and the saved values', () => {
    open({ person: saved });

    screen.getByRole('heading', {
      level: 1,
      name: 'Edit Maria Magdalena du Toit',
    });
    expect(
      (screen.getByLabelText('Given names') as HTMLInputElement).value
    ).toBe('Maria Magdalena');
    expect((screen.getByLabelText('Birth') as HTMLInputElement).value).toBe(
      'ABT 1856'
    );
    expect((screen.getByLabelText('Sex') as HTMLSelectElement).value).toBe('F');
    screen.getByRole('button', { name: 'Remove Dutoit' });
    expect((screen.getByLabelText('Notes') as HTMLTextAreaElement).value).toBe(
      'A note.'
    );
  });

  // PPL-02
  it('links to the Relationships page of the Person', () => {
    open({ person: saved });

    expect(
      screen.getByRole('link', { name: 'Relationships' }).getAttribute('href')
    ).toBe(`/people/${ID}/relationships`);
  });

  it('updates with the version it read', async () => {
    const { create, update } = open({ person: saved });

    type('Surname', 'Smit');
    save();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/people'));

    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({
      person: expect.objectContaining({ id: ID, surname: 'Smit' }),
      version: 3,
    });
    expect(nav.push).toHaveBeenCalledWith('/people');
  });

  it('shows the conflict state, saves nothing more, and Reload refreshes', async () => {
    open({ person: saved }, { error: 'conflict', ok: false });

    save();
    await screen.findByText('This person changed while you were editing');
    screen.getByText(
      'Nothing was saved. Reload to see the latest version, then make your changes again.'
    );
    expect(nav.push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(nav.refresh).toHaveBeenCalledOnce();
  });
});

// PPL-01
describe('a failed save', () => {
  it.each([
    ['not-found', { error: 'not-found', ok: false } as const],
    ['invalid', { error: 'invalid', ok: false } as const],
  ])('shows the toast and keeps every value for %s', async (_kind, stub) => {
    open({}, stub);
    fill();
    save();
    await screen.findByText("Couldn't save. Your changes are still here.");
    expect((screen.getByLabelText('Surname') as HTMLInputElement).value).toBe(
      'Smit'
    );
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('shows the toast, and sends nothing, for an input the form cannot name a field for', async () => {
    const { create } = open();

    fill();
    fireEvent.change(screen.getByLabelText('Spelling variants'), {
      target: { value: 'x'.repeat(201) },
    });
    fireEvent.keyDown(screen.getByLabelText('Spelling variants'), {
      key: 'Enter',
    });
    save();
    await screen.findByText("Couldn't save. Your changes are still here.");

    expect(create).not.toHaveBeenCalled();
  });

  it('shows the toast when the action throws, and Esc dismisses it', async () => {
    open({ create: () => Promise.reject(new Error('offline')) });
    fill();
    save();

    const toast = await screen.findByText(
      "Couldn't save. Your changes are still here."
    );

    fireEvent.keyDown(toast, { key: 'Escape' });
    expect(
      screen.queryByText("Couldn't save. Your changes are still here.")
    ).toBeNull();
  });

  it('shows a field error that the server gives', async () => {
    open({}, { error: { fields: { surname: 'required' } }, ok: false });
    fill();
    save();
    expect(await screen.findByText('1 field needs fixing')).toBeVisible();

    expect(screen.getByText('Enter the surname.')).toBeVisible();
  });
});

// PPL-01
describe('leaving', () => {
  it('links Cancel and the back link to the list with no prompt', () => {
    open();
    fill();

    expect(
      screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')
    ).toBe('/people');
    expect(
      screen.getByRole('link', { name: 'People' }).getAttribute('href')
    ).toBe('/people');
  });
});

// PPL-02, NFR-05
describe('the leave warning', () => {
  const link = () => screen.getByRole('link', { name: 'Relationships' });

  it('shows no dialog for the link before an edit', () => {
    open({ person: saved });

    expect(fireEvent.click(link())).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each([
    ['Given names', 'Ana'],
    ['Maiden name', 'Botha'],
    ['Sex', 'M'],
    ['Notes', 'Other'],
  ])('stops the link and warns after a change to %s', (label, value) => {
    open({ person: saved });
    type(label, value);

    expect(fireEvent.click(link())).toBe(false);
    screen.getByRole('dialog', { name: 'Leave without saving?' });
    screen.getByText(
      'You changed this person. If you leave now, the changes are lost.'
    );
  });

  it('warns after an input to a date field', () => {
    open({ person: saved });
    fireEvent.input(screen.getByLabelText('Birth'), {
      target: { value: '1850' },
    });

    expect(fireEvent.click(link())).toBe(false);
    screen.getByRole('dialog');
  });

  it('closes on Keep editing and keeps the changes', () => {
    open({ person: saved });
    type('Surname', 'Smit');
    fireEvent.click(link());
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect((screen.getByLabelText('Surname') as HTMLInputElement).value).toBe(
      'Smit'
    );
  });

  it('closes on the Close button', () => {
    open({ person: saved });
    type('Surname', 'Smit');
    fireEvent.click(link());
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('gives Leave without saving the link of the page', () => {
    open({ person: saved });
    type('Surname', 'Smit');
    fireEvent.click(link());

    expect(
      screen
        .getByRole('link', { name: 'Leave without saving' })
        .getAttribute('href')
    ).toBe(`/people/${ID}/relationships`);
  });

  it('shows no dialog for Cancel or the back link after an edit', () => {
    open({ person: saved });
    type('Surname', 'Smit');

    expect(fireEvent.click(screen.getByRole('link', { name: 'Cancel' }))).toBe(
      true
    );
    expect(fireEvent.click(screen.getByRole('link', { name: 'People' }))).toBe(
      true
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

// PPL-01
describe('the first render', () => {
  it('shows the maiden name of a saved Person', () => {
    open({ person: saved });

    expect(
      (screen.getByLabelText('Maiden name') as HTMLInputElement).value
    ).toBe('Rossouw');
  });

  it('lists the four sex options by their labels', () => {
    open();

    expect(
      within(screen.getByLabelText('Sex'))
        .getAllByRole('option')
        .map(option => option.textContent)
    ).toEqual(['Female', 'Male', 'Unknown', 'Intersex']);
  });

  it('shows no error alert, no conflict alert and no toast before a save', () => {
    open();

    expect(screen.queryByText(/fields? needs? fixing/)).toBeNull();
    expect(screen.queryByText(/need fixing/)).toBeNull();
    expect(
      screen.queryByText('This person changed while you were editing')
    ).toBeNull();
    expect(
      screen.queryByText("Couldn't save. Your changes are still here.")
    ).toBeNull();
  });

  it('stops the browser from sending the form', () => {
    open();

    // eslint-disable-next-line testing-library/no-node-access -- the test sends the form element itself
    const form = document.getElementById('person-form')!;

    expect(fireEvent.submit(form)).toBe(false);
  });
});

// PPL-01
describe('the errors of a form', () => {
  it('clears only the error of the field that the user fixes', async () => {
    open();
    save();
    await screen.findByText('2 fields need fixing');

    type('Given names', 'Ana');

    expect(screen.queryByText('Enter the given names.')).toBeNull();
    screen.getByText('Enter the surname.');
    screen.getByText('1 field needs fixing');
  });

  it('keeps the error of a name while the user types only spaces', async () => {
    open();
    save();
    await screen.findByText('2 fields need fixing');

    type('Given names', '  ');

    expect(screen.getByText('Enter the given names.')).toBeVisible();
    expect(screen.getByText('2 fields need fixing')).toBeVisible();
  });

  it('clears the spelling error when the user removes a spelling', async () => {
    open({
      person: {
        ...saved,
        variants: Array.from({ length: 21 }, (_, i) => `v${i}`),
      },
    });
    save();
    await screen.findByText('Use at most 20 spellings.');

    fireEvent.click(screen.getByRole('button', { name: 'Remove v0' }));

    expect(screen.queryByText('Use at most 20 spellings.')).toBeNull();
  });

  it('clears the errors of an earlier save when the next save passes', async () => {
    const { create } = open();

    fill();
    fireEvent.input(screen.getByLabelText('Birth'), {
      target: { value: '31 FEB 1850' },
    });
    save();
    await screen.findByText('1 field needs fixing');

    fireEvent.input(screen.getByLabelText('Birth'), {
      target: { value: '1850' },
    });
    save();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/people'));

    expect(create).toHaveBeenCalledOnce();
    expect(screen.queryByText('1 field needs fixing')).toBeNull();
  });

  it.each(['Birth', 'Death'])(
    'checks the text of %s again at the next save',
    async label => {
      open();
      fill();
      fireEvent.input(screen.getByLabelText(label), {
        target: { value: '31 FEB 1850' },
      });
      save();
      await screen.findByText('February 1850 has 28 days.');

      fireEvent.input(screen.getByLabelText(label), {
        target: { value: '14/03/1850' },
      });
      save();

      await screen.findByText(
        'Use a date like 1850, 14 MAR 1850, ABT 1850 or BET 1850 AND 1855.'
      );
      expect(screen.queryByText('February 1850 has 28 days.')).toBeNull();
    }
  );
});

// PPL-01
describe('after a save', () => {
  it('does not keep Save busy after the save fails', async () => {
    open({ person: saved }, { error: 'conflict', ok: false });
    save();
    await screen.findByText('This person changed while you were editing');

    expect(screen.queryByRole('button', { name: 'Saving…' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty(
      'disabled',
      false
    );
  });

  it('hides the toast when Try again starts a save that succeeds', async () => {
    let calls = 0;
    const create = vi.fn((): Promise<SaveResult> => {
      calls += 1;

      return calls === 1
        ? Promise.reject(new Error('offline'))
        : Promise.resolve(ok());
    });

    open({ create });
    fill();
    save();
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/people'));

    expect(
      screen.queryByText("Couldn't save. Your changes are still here.")
    ).toBeNull();
  });

  it('hides the toast when Save starts a save that succeeds', async () => {
    let calls = 0;
    const create = vi.fn((): Promise<SaveResult> => {
      calls += 1;

      return calls === 1
        ? Promise.reject(new Error('offline'))
        : Promise.resolve(ok());
    });

    open({ create });
    fill();
    save();
    await screen.findByText("Couldn't save. Your changes are still here.");
    save();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/people'));

    expect(
      screen.queryByText("Couldn't save. Your changes are still here.")
    ).toBeNull();
  });

  it('does not tick Deceased for a death of spaces', () => {
    open();
    fireEvent.input(screen.getByLabelText('Death'), {
      target: { value: '   ' },
    });

    const box = screen.getByLabelText('Deceased') as HTMLInputElement;

    expect(box.checked).toBe(false);
    expect(box.disabled).toBe(false);
  });
});
