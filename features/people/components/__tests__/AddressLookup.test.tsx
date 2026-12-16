import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { Suggestion } from '@ks/lib/domain/places/types.ts';

import { AddressLookup } from '@ks/features/people/components/AddressLookup';

// PIN-01. Data is synthetic.
const FARM: Suggestion = {
  latitude: -29.12,
  longitude: 26.21,
  name: 'Example Farm',
  precision: 'farm',
  province: 'Free State',
  town: 'Example Town',
};
const TOWN: Suggestion = {
  latitude: -32.25,
  longitude: 24.54,
  name: 'Graaff-Reinet',
  precision: 'town',
};

type Answer = Awaited<
  ReturnType<Parameters<typeof AddressLookup>[0]['onLookUp']>
>;

const setup = (
  answer: () => Promise<Answer> = async () => ({
    ok: true,
    value: [FARM, TOWN],
  })
) => {
  const onLookUp = vi.fn(answer);
  const onPick = vi.fn();

  render(
    <>
      <AddressLookup onLookUp={onLookUp} onPick={onPick} />
      <button type='button'>Outside</button>
    </>
  );

  return { onLookUp, onPick };
};

const field = () =>
  screen.getByRole('combobox', { name: 'Address as recorded' });
const lookUp = () => screen.getByRole('button', { name: /Look up|Looking up/ });
const type = (value: string) =>
  fireEvent.change(field(), { target: { value } });
/** Starts a lookup. The answer comes later. */
const start = () => fireEvent.click(lookUp());
/** Starts a lookup and waits until its answer ends the busy state. */
const press = async () => {
  start();
  await waitFor(() => expect(lookUp().textContent).toBe('Look up'));
};
const list = () => screen.queryByRole('listbox', { name: 'Address matches' });

it('disables Look up for an empty or blank address, and enables it for text', () => {
  setup();
  expect((lookUp() as HTMLButtonElement).disabled).toBe(true);
  type('   ');
  expect((lookUp() as HTMLButtonElement).disabled).toBe(true);
  type('Example Farm');
  expect((lookUp() as HTMLButtonElement).disabled).toBe(false);
});

it('disables Look up with `disabled`', () => {
  render(<AddressLookup disabled onLookUp={vi.fn()} onPick={vi.fn()} />);
  type('Example Farm');
  expect((lookUp() as HTMLButtonElement).disabled).toBe(true);
});

it('sends the trimmed address and lists the rows with the first active and the focus in the field', async () => {
  const { onLookUp } = setup();

  type('  Example Farm ');
  await press();

  expect(onLookUp).toHaveBeenCalledWith('Example Farm');
  expect(list()).not.toBeNull();
  expect(
    screen.getAllByRole('option').map(option => option.textContent)
  ).toEqual([
    'Example FarmExample Town · Free State · Farm',
    'Graaff-ReinetTown or city',
  ]);
  expect(screen.getAllByRole('option')[0]!.getAttribute('aria-selected')).toBe(
    'true'
  );
  expect(field()).toHaveFocus();
  expect(field().getAttribute('aria-expanded')).toBe('true');
});

it('shows the busy state while the call runs', async () => {
  let finish: (answer: Answer) => void = () => {};

  setup(() => new Promise(resolve => (finish = resolve)));
  type('Example Farm');
  start();
  expect(lookUp().textContent).toContain('Looking up');
  expect(lookUp().getAttribute('aria-busy')).toBe('true');
  await act(async () => finish({ ok: true, value: [FARM] }));
  expect(lookUp().textContent).toBe('Look up');
});

it('picks the second row with Down and Enter, and closes the list', async () => {
  const { onPick } = setup();

  type('Example Farm');
  await press();
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  fireEvent.keyDown(field(), { key: 'Enter' });

  expect(onPick).toHaveBeenCalledWith(TOWN);
  expect(list()).toBeNull();
});

it('picks the first row with Enter, and a press on a row picks it', async () => {
  const { onPick } = setup();

  type('Example Farm');
  await press();
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(onPick).toHaveBeenLastCalledWith(FARM);

  await press();
  fireEvent.click(screen.getByRole('button', { name: /Graaff-Reinet/ }));
  expect(onPick).toHaveBeenLastCalledWith(TOWN);
  expect(list()).toBeNull();
});

it('closes the list with Esc or a press outside, with no pick', async () => {
  const { onPick } = setup();

  type('Example Farm');
  await press();
  fireEvent.keyDown(field(), { key: 'Escape' });
  expect(list()).toBeNull();

  await press();
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }));
  expect(list()).toBeNull();
  expect(onPick).not.toHaveBeenCalled();
});

it('runs Look up on Enter with the list closed, and not for an empty address', async () => {
  const { onLookUp } = setup();

  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(onLookUp).not.toHaveBeenCalled();

  type('Example Farm');
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(onLookUp).toHaveBeenCalledOnce();
  await screen.findByRole('listbox', { name: 'Address matches' });
});

it('ignores another key', () => {
  const { onLookUp } = setup();

  type('Example Farm');
  fireEvent.keyDown(field(), { key: 'a' });
  expect(onLookUp).not.toHaveBeenCalled();
});

it('runs no second call while one is pending', () => {
  const { onLookUp } = setup(() => new Promise(() => {}));

  type('Example Farm');
  start();
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(onLookUp).toHaveBeenCalledOnce();
});

it('closes the list on an edit, and drops a pending answer', async () => {
  let finish: (answer: Answer) => void = () => {};

  setup(() => new Promise(resolve => (finish = resolve)));
  type('Example Farm');
  start();
  type('Example Farm 2');
  await act(async () => finish({ ok: true, value: [FARM] }));
  expect(list()).toBeNull();
  expect(lookUp().textContent).toBe('Look up');
});

it('closes the list when the address is edited', async () => {
  setup();
  type('Example Farm');
  await press();
  type('Example');
  expect(list()).toBeNull();
});

it('shows no list for an empty answer, unavailable or a thrown call', async () => {
  const answers: (() => Promise<Answer>)[] = [
    async () => ({ ok: true, value: [] }),
    async () => ({ error: 'unavailable', ok: false }),
    async () => {
      throw new Error('network');
    },
  ];

  for (const answer of answers) {
    const { unmount } = render(
      <AddressLookup onLookUp={answer} onPick={vi.fn()} />
    );

    type('Example Farm');
    await press();
    expect(list()).toBeNull();
    expect((lookUp() as HTMLButtonElement).disabled).toBe(false);
    unmount();
  }
});

it('shows the error under the field and keeps the text as a form field', () => {
  render(
    <form data-testid='form'>
      <AddressLookup error='Too long' onLookUp={vi.fn()} onPick={vi.fn()} />
    </form>
  );
  type('Example Farm');
  screen.getByText('Too long');
  expect(
    new FormData(screen.getByTestId('form') as HTMLFormElement).get('address')
  ).toBe('Example Farm');
});
