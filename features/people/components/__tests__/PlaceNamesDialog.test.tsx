import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it, onTestFinished, vi } from 'vitest';

import type { SaveNamesResult } from '@ks/features/people/components/types.ts';
import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type { NameRow } from '@ks/lib/domain/places/types.ts';

import { PlaceNamesDialog } from '@ks/features/people/components/PlaceNamesDialog';
import { EMPTY_ROW } from '@ks/lib/domain/places/name-rows.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// EXP-04. Data is synthetic.
const PLACE = '01900000-0000-7000-a000-0000000000c1' as PlaceId;
const NAMED: NameRow[] = [
  { from: '1820', name: 'Port Elizabeth', to: '2021' },
  { from: '2021', name: 'Gqeberha', to: '' },
];
const EMPTY = EMPTY_ROW;

const setup = (
  rows: NameRow[] = NAMED,
  props: Partial<Parameters<typeof PlaceNamesDialog>[0]> = {}
) => {
  const onClose = vi.fn();
  const save = vi.fn().mockResolvedValue({ ok: true, value: {} });
  const reload = vi.fn().mockResolvedValue({ names: [], version: 5 });

  render(
    <PlaceNamesDialog
      onClose={onClose}
      placeId={PLACE}
      reload={reload}
      rows={rows}
      save={save}
      version={3}
      {...props}
    />
  );

  return { onClose, reload, save };
};

const button = (name: string) =>
  screen.getByRole('button', { hidden: true, name });
const dialog = (name: string) =>
  screen.getByRole('dialog', { hidden: true, name });
// The leave question has its own Close button, after the one of the names.
const closeOfNames = () =>
  screen.getAllByRole('button', { hidden: true, name: 'Close' })[0];
const nameFields = () => screen.getAllByLabelText('Name');
const type = (field: HTMLElement, value: string) =>
  fireEvent.change(field, { target: { value } });

it('saves the rows and the version that it read, then closes', async () => {
  const { onClose, save } = setup();

  fireEvent.click(button('Save'));

  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  // The request holds the text of the rows. The action parses the dates itself, so a dated name saves.
  expect(save).toHaveBeenCalledWith({
    input: { names: NAMED, placeId: PLACE },
    version: 3,
  });
  expect(
    placeNamesInputSchema.safeParse(save.mock.calls[0][0].input).success
  ).toBe(true);
});

it('shows one empty row for a Place with no name', () => {
  setup([EMPTY]);

  expect(nameFields()).toHaveLength(1);
  expect(nameFields()[0]).toHaveProperty('value', '');
});

it('saves no name when the last row is removed', async () => {
  const { save } = setup([NAMED[0]]);

  fireEvent.click(button('Remove Port Elizabeth'));
  fireEvent.click(button('Save'));

  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0][0].input.names).toEqual([]);
});

it('reads "Enter a name." on an empty name and saves nothing', () => {
  const { save } = setup([EMPTY]);

  fireEvent.click(button('Save'));

  screen.getByText('Enter a name.');
  expect(save).not.toHaveBeenCalled();
});

it('reads the To message when To is before From, and the date message on a bad From', () => {
  const { save } = setup([
    { from: '1850', name: 'A', to: '1820' },
    { from: '1850s', name: 'B', to: '' },
  ]);

  fireEvent.click(button('Save'));

  screen.getByText('Enter a To date after the From date.');
  expect(screen.getAllByText(/Use a date like/).length).toBeGreaterThan(0);
  expect(save).not.toHaveBeenCalled();
});

it('drops the error of a field that the user changes, and of a removed row', () => {
  setup([EMPTY, { ...EMPTY, name: 'B' }]);

  fireEvent.click(button('Save'));
  screen.getByText('Enter a name.');
  type(nameFields()[0], 'A');
  expect(screen.queryByText('Enter a name.')).toBeNull();
});

it('moves the error of a row with the row when an earlier row is removed', () => {
  setup([{ ...EMPTY, name: 'A' }, EMPTY]);

  fireEvent.click(button('Save'));
  expect(screen.getAllByText('Enter a name.')).toHaveLength(1);
  fireEvent.click(button('Remove A'));

  expect(nameFields()).toHaveLength(1);
  expect(screen.getAllByText('Enter a name.')).toHaveLength(1);
});

it('adds a row, and at 20 rows disables "Add a name" with its helper', () => {
  setup([EMPTY]);

  for (let count = 1; count < 20; count += 1) {
    fireEvent.click(button('Add a name'));
  }

  expect(nameFields()).toHaveLength(20);
  expect(button('Add a name')).toHaveProperty('disabled', true);
  screen.getByText('Up to 20 names.');
});

it('disables Save while the save runs', async () => {
  let finish: (value: SaveNamesResult) => void = () => {};
  const save = vi.fn(
    () =>
      new Promise<SaveNamesResult>(resolve => {
        finish = resolve;
      })
  );
  const { onClose } = setup(NAMED, { save });

  fireEvent.click(button('Save'));

  await waitFor(() =>
    expect(button('Saving…')).toHaveProperty('disabled', true)
  );
  expect(
    within(button('Saving…'))
      .getByRole('img', { hidden: true })
      .getAttribute('data-icon')
  ).toBe('spinner');
  expect(save).toHaveBeenCalledTimes(1);
  finish({ ok: true, value: {} });
  await waitFor(() => expect(onClose).toHaveBeenCalled());
});

it.each<[string, () => Promise<SaveNamesResult>]>([
  ['rejects', () => Promise.reject(new Error('down'))],
  ['answers invalid', () => Promise.resolve({ error: 'invalid', ok: false })],
])(
  'keeps the rows and shows the error when the save %s',
  async (_how, save) => {
    const { onClose } = setup(NAMED, { save });

    type(nameFields()[0], 'Algoa Bay');
    fireEvent.click(button('Save'));

    await screen.findByText("Couldn't save the names");
    expect(nameFields()[0]).toHaveProperty('value', 'Algoa Bay');
    expect(button('Save')).toHaveProperty('disabled', false);
    expect(onClose).not.toHaveBeenCalled();
  }
);

it('shows the conflict and puts the saved names in the rows on Reload', async () => {
  const { reload } = setup(NAMED, {
    reload: vi.fn().mockResolvedValue({
      names: [{ name: 'Nelson Mandela Bay' }],
      version: 6,
    }),
    save: vi.fn().mockResolvedValue({ error: 'conflict', ok: false }),
  });

  fireEvent.click(button('Save'));
  await screen.findByText('These names changed while you were editing');
  expect(reload).not.toHaveBeenCalled();
  fireEvent.click(button('Reload'));

  await waitFor(() => expect(nameFields()).toHaveLength(1));
  expect(nameFields()[0]).toHaveProperty('value', 'Nelson Mandela Bay');
  expect(
    screen.queryByText('These names changed while you were editing')
  ).toBeNull();
});

it('keeps no row after Reload when the Place has no name, and saves the new version', async () => {
  const save = vi
    .fn()
    .mockResolvedValueOnce({ error: 'conflict', ok: false })
    .mockResolvedValueOnce({ ok: true, value: {} });
  const { onClose } = setup([EMPTY], {
    reload: vi.fn().mockResolvedValue({ names: [], version: 7 }),
    save,
  });

  type(nameFields()[0], 'A');
  fireEvent.click(button('Save'));
  fireEvent.click(await screen.findByRole('button', { name: 'Reload' }));
  await waitFor(() =>
    expect(screen.queryAllByLabelText('Name')).toHaveLength(0)
  );
  fireEvent.click(button('Save'));

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(save.mock.calls[1][0].version).toBe(7);
});

it('shows the failed save when Reload fails', async () => {
  setup(NAMED, {
    reload: vi.fn().mockRejectedValue(new Error('down')),
    save: vi.fn().mockResolvedValue({ error: 'conflict', ok: false }),
  });

  fireEvent.click(button('Save'));
  fireEvent.click(await screen.findByRole('button', { name: 'Reload' }));

  await screen.findByText("Couldn't save the names");
  expect(
    screen.queryByText('These names changed while you were editing')
  ).toBeNull();
});

it('closes at once on Cancel or Close when no row changed', () => {
  const { onClose } = setup();

  fireEvent.click(button('Cancel'));
  fireEvent.click(closeOfNames());

  expect(onClose).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('button', { name: 'Keep editing' })).toBeNull();
});

it('closes at once on Esc when no row changed', () => {
  const { onClose } = setup();
  const event = new Event('cancel', { cancelable: true });

  fireEvent(dialog('Place names'), event);

  expect(event.defaultPrevented).toBe(false);
  expect(onClose).not.toHaveBeenCalled();
});

it('asks "Leave without saving?" on Cancel when a row changed, and keeps the rows', () => {
  const { onClose } = setup();

  type(nameFields()[0], 'Algoa Bay');
  fireEvent.click(button('Cancel'));

  screen.getByText(
    'You changed these names. If you leave now, the changes are lost.'
  );
  fireEvent.click(button('Keep editing'));
  expect(onClose).not.toHaveBeenCalled();
  expect(nameFields()[0]).toHaveProperty('value', 'Algoa Bay');
});

it('asks on Esc when a row changed, and does not close the dialog', () => {
  const { onClose } = setup();
  const event = new Event('cancel', { cancelable: true });

  type(nameFields()[0], 'Algoa Bay');
  fireEvent(dialog('Place names'), event);

  expect(event.defaultPrevented).toBe(true);
  expect(onClose).not.toHaveBeenCalled();
  screen.getByRole('button', { hidden: true, name: 'Leave without saving' });
});

it('closes on "Leave without saving"', () => {
  const { onClose } = setup();

  type(nameFields()[0], 'Algoa Bay');
  fireEvent.click(closeOfNames());
  fireEvent.click(button('Leave without saving'));

  expect(onClose).toHaveBeenCalledTimes(1);
});

it('treats a restored row as no change', () => {
  const { onClose } = setup();

  type(nameFields()[0], 'Algoa Bay');
  type(nameFields()[0], 'Port Elizabeth');
  fireEvent.click(button('Cancel'));

  expect(onClose).toHaveBeenCalledTimes(1);
});

const FAILED_TITLE = "Couldn't save the names";
const CONFLICT_TITLE = 'These names changed while you were editing';
// The leave question is the second dialog. A closed dialog has no name, so a name cannot find it.
const leaveIsOpen = () =>
  screen.getAllByRole('dialog', { hidden: true })[1]!.hasAttribute('open');

it('shows no alert when the dialog opens', () => {
  setup();

  expect(screen.queryByText(FAILED_TITLE)).toBeNull();
  expect(screen.queryByText(CONFLICT_TITLE)).toBeNull();
});

it('keeps the other errors of a row and of the other rows when the user changes one field', () => {
  setup([{ from: '1850', name: '', to: '1820' }, EMPTY]);

  fireEvent.click(button('Save'));
  expect(screen.getAllByText('Enter a name.')).toHaveLength(2);
  screen.getByText('Enter a To date after the From date.');
  type(nameFields()[0], 'A');

  expect(screen.getAllByText('Enter a name.')).toHaveLength(1);
  screen.getByText('Enter a To date after the From date.');
});

it('stops the browser from sending the form', () => {
  const sent: boolean[] = [];
  const onSubmit = (event: Event) => sent.push(event.defaultPrevented);

  setup();
  document.addEventListener('submit', onSubmit);
  onTestFinished(() => document.removeEventListener('submit', onSubmit));
  fireEvent.click(button('Save'));

  expect(sent).toEqual([true]);
});

it('takes the saved names as the start after Reload, so Cancel closes at once', async () => {
  const { onClose } = setup(NAMED, {
    reload: vi.fn().mockResolvedValue({
      names: [{ name: 'Nelson Mandela Bay' }],
      version: 6,
    }),
    save: vi.fn().mockResolvedValue({ error: 'conflict', ok: false }),
  });

  fireEvent.click(button('Save'));
  fireEvent.click(await screen.findByRole('button', { name: 'Reload' }));
  await waitFor(() => expect(nameFields()).toHaveLength(1));
  expect(screen.queryByText(FAILED_TITLE)).toBeNull();
  fireEvent.click(button('Cancel'));

  expect(onClose).toHaveBeenCalledTimes(1);
  expect(leaveIsOpen()).toBe(false);
});

it('gives each row its own key when the user adds rows', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});

  onTestFinished(() => error.mockRestore());
  setup([EMPTY]);
  fireEvent.click(button('Add a name'));
  fireEvent.click(button('Add a name'));

  expect(nameFields()).toHaveLength(3);
  expect(error).not.toHaveBeenCalled();
});

it('gives each row its own key when the user adds rows after Reload', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});

  onTestFinished(() => error.mockRestore());
  setup([EMPTY], {
    reload: vi
      .fn()
      .mockResolvedValue({ names: [{ name: 'A' }, { name: 'B' }], version: 6 }),
    save: vi.fn().mockResolvedValue({ error: 'conflict', ok: false }),
  });
  type(nameFields()[0], 'A');
  fireEvent.click(button('Save'));
  fireEvent.click(await screen.findByRole('button', { name: 'Reload' }));
  await waitFor(() => expect(nameFields()).toHaveLength(2));
  for (let count = 0; count < 3; count += 1) {
    fireEvent.click(button('Add a name'));
  }

  expect(nameFields()).toHaveLength(5);
  expect(error).not.toHaveBeenCalled();
});

it('clears the conflict and the failed save alerts when the user saves again', async () => {
  const save = vi
    .fn()
    .mockResolvedValueOnce({ error: 'conflict', ok: false })
    .mockResolvedValueOnce({ error: 'invalid', ok: false })
    .mockResolvedValueOnce({ ok: true, value: {} });
  const { onClose } = setup(NAMED, { save });

  fireEvent.click(button('Save'));
  await screen.findByText(CONFLICT_TITLE);
  fireEvent.click(button('Save'));
  await screen.findByText(FAILED_TITLE);
  expect(screen.queryByText(CONFLICT_TITLE)).toBeNull();
  fireEvent.click(button('Save'));

  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(screen.queryByText(FAILED_TITLE)).toBeNull();
});

it('opens the leave question on Esc when a row changed', () => {
  setup();

  type(nameFields()[0], 'Algoa Bay');
  expect(leaveIsOpen()).toBe(false);
  fireEvent(dialog('Place names'), new Event('cancel', { cancelable: true }));

  expect(leaveIsOpen()).toBe(true);
});

it('closes the leave question on "Keep editing" and on "Leave without saving"', () => {
  const { onClose } = setup();

  type(nameFields()[0], 'Algoa Bay');
  fireEvent.click(button('Cancel'));
  expect(leaveIsOpen()).toBe(true);
  fireEvent.click(button('Keep editing'));
  expect(leaveIsOpen()).toBe(false);

  fireEvent.click(button('Cancel'));
  fireEvent.click(button('Leave without saving'));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(leaveIsOpen()).toBe(false);
});
