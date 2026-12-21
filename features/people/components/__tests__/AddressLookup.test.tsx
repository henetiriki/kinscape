import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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
  // `useDismiss` adds its pointerdown listener in an effect, which can run after the label changes,
  // and a press before it is lost. The empty `act` runs the effect first.
  // eslint-disable-next-line testing-library/no-unnecessary-act -- the act only flushes that effect
  await act(async () => {});
};
const list = () => screen.queryByRole('listbox', { name: 'Address matches' });
/** Sets up a lookup whose answer stays pending until the returned function gives it. */
const setupPending = () => {
  let finish: (answer: Answer) => void = () => {};

  setup(() => new Promise(resolve => (finish = resolve)));
  type('Example Farm');

  return (answer: Answer) => finish(answer);
};
/** Presses Enter in the field and gives the event, so a test can read `defaultPrevented`. */
const pressEnter = () => {
  const enter = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'Enter',
  });

  fireEvent(field(), enter);

  return enter;
};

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
  const finish = setupPending();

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
  const finish = setupPending();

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

// PIN-01 (GEO.4 D7)
it('opens no list on Down or Up with no rows, and Enter then looks up, not saves', async () => {
  const { onLookUp } = setup(async () => ({ error: 'unavailable', ok: false }));

  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  fireEvent.keyDown(field(), { key: 'ArrowUp' });
  expect(list()).toBeNull();
  expect(field().getAttribute('aria-expanded')).toBe('false');

  type('Example Farm');
  await press();
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  expect(list()).toBeNull();

  expect(pressEnter().defaultPrevented).toBe(true);
  expect(onLookUp).toHaveBeenCalledTimes(2);
});

// PIN-01 (GEO.4 D7, GEO.5)
it('looks up again on Enter while the "no match" line shows, and does not save', async () => {
  const { onLookUp } = setup(async () => ({ ok: true, value: [] }));

  type('Nowhere Road, Example');
  await press();
  screen.getByText('No places match this address');

  expect(pressEnter().defaultPrevented).toBe(true);
  expect(onLookUp).toHaveBeenCalledTimes(2);
});

// PIN-01 (GEO.4 D9)
it('drops the rows of the last answer on an edit, so Down and Enter pick nothing', async () => {
  const { onPick } = setup();

  type('Example Farm');
  await press();
  type('Graaff-Reinet');
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  fireEvent.keyDown(field(), { key: 'Enter' });

  expect(list()).toBeNull();
  expect(onPick).not.toHaveBeenCalled();
});

// PIN-01
it('drops an answer that arrives after the form unmounts', async () => {
  let finish: (answer: Answer) => void = () => {};
  const { unmount } = render(
    <AddressLookup
      onLookUp={() => new Promise(resolve => (finish = resolve))}
      onPick={vi.fn()}
    />
  );

  type('Example Farm');
  start();
  unmount();
  await act(async () => finish({ ok: true, value: [FARM] }));
  expect(screen.queryByRole('combobox')).toBeNull();
});

// PIN-01, NFR-06
it('closes the list when the focus leaves the field', async () => {
  setup();
  type('Example Farm');
  await press();
  expect(field().getAttribute('aria-expanded')).toBe('true');
  fireEvent.blur(field());
  expect(list()).toBeNull();
  expect(field().getAttribute('aria-expanded')).toBe('false');
});

// PIN-01 (GEO.4 D8)
it('moves the focus to the field only from the field, the button or nowhere', async () => {
  const finish = setupPending();

  // The focus is in the field when the answer arrives.
  field().focus();
  fireEvent.keyDown(field(), { key: 'Enter' });
  await act(async () => finish({ ok: true, value: [FARM] }));
  expect(field()).toHaveFocus();
  fireEvent.keyDown(field(), { key: 'Escape' });

  // The user has gone on to another field.
  type('Example Farm 2');
  start();

  const outside = screen.getByRole('button', { name: 'Outside' });

  outside.focus();
  await act(async () => finish({ ok: true, value: [FARM] }));
  expect(outside).toHaveFocus();
  expect(list()).not.toBeNull();
});

const WARNING =
  'Address lookup is not available now. Click the map or type coordinates.';

// PIN-01
it('shows the "no match" line for an empty answer, with no credit line and no rows', async () => {
  setup(async () => ({ ok: true, value: [] }));
  type('Nowhere Road, Example');
  await press();

  expect(list()).not.toBeNull();
  expect(screen.getByRole('status').textContent).toBe(
    'No places match this address'
  );
  expect(screen.queryAllByRole('option')).toEqual([]);
  expect(screen.queryByRole('link')).toBeNull();
  expect((lookUp() as HTMLButtonElement).disabled).toBe(false);
});

// PIN-01 (GEO.5 D6)
it.each([
  [
    'unavailable',
    async (): Promise<Answer> => ({ error: 'unavailable', ok: false }),
  ],
  [
    'a thrown call',
    async (): Promise<Answer> => {
      throw new Error('network');
    },
  ],
])('shows the warning, and no list, for %s', async (_name, answer) => {
  setup(answer);
  type('Example Farm');
  await press();

  expect(list()).toBeNull();
  screen.getByText(WARNING);
  expect((lookUp() as HTMLButtonElement).disabled).toBe(false);
  expect(field()).not.toBeDisabled();
});

// PIN-01 (GEO.5 D7)
it.each([
  [
    'the "no match" line',
    async (): Promise<Answer> => ({ ok: true, value: [] }),
  ],
  [
    'the warning',
    async (): Promise<Answer> => ({ error: 'unavailable', ok: false }),
  ],
])('hides %s when the address is edited', async (_name, answer) => {
  setup(answer);
  type('Example Farm');
  await press();
  type('Example Farm 2');

  expect(list()).toBeNull();
  expect(screen.queryByText(WARNING)).toBeNull();
  expect(screen.queryByText('No places match this address')).toBeNull();
});

// NFR-08
describe('the credit line', () => {
  it('ends a list with rows, outside the listbox, and the arrow keys skip it', async () => {
    const { onPick } = setup();

    type('Example Farm');
    await press();

    expect(within(screen.getByRole('listbox')).queryByRole('link')).toBeNull();
    screen.getByRole('link', { name: 'OpenStreetMap' });
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(onPick).toHaveBeenCalledWith(FARM);
  });

  it('keeps the list open when the focus moves to its link, and closes it when the focus leaves', async () => {
    setup();
    type('Example Farm');
    await press();

    const link = screen.getByRole('link', { name: 'OpenStreetMap' });

    fireEvent.blur(field(), { relatedTarget: link });
    expect(list()).not.toBeNull();
    fireEvent.blur(link, { relatedTarget: field() });
    expect(list()).not.toBeNull();
    fireEvent.blur(link, {
      relatedTarget: screen.getByRole('button', { name: 'Outside' }),
    });
    expect(list()).toBeNull();
  });

  // The Tab order is the field, Look up, then the link.
  it('keeps the list open while the focus stays in the field, Look up or the link', async () => {
    setup();
    type('Example Farm');
    await press();

    const link = screen.getByRole('link', { name: 'OpenStreetMap' });

    fireEvent.blur(field(), { relatedTarget: lookUp() });
    expect(list()).not.toBeNull();
    fireEvent.blur(lookUp(), { relatedTarget: link });
    expect(list()).not.toBeNull();
    fireEvent.blur(lookUp(), {
      relatedTarget: screen.getByRole('button', { name: 'Outside' }),
    });
    expect(list()).toBeNull();
  });
});

// PIN-01, NFR-06
it('closes the "no match" list when the focus moves to another control', async () => {
  setup(async () => ({ ok: true, value: [] }));
  type('Nowhere Road, Example');
  await press();
  fireEvent.blur(field(), {
    relatedTarget: screen.getByRole('button', { name: 'Outside' }),
  });
  expect(list()).toBeNull();
});

// PIN-01 (GEO.5 D8)
it('starts with the text of `defaultValue`, and Look up is enabled', () => {
  render(
    <AddressLookup
      defaultValue='Farm Example, district Example'
      onLookUp={vi.fn()}
      onPick={vi.fn()}
    />
  );
  expect(field()).toHaveValue('Farm Example, district Example');
  expect((lookUp() as HTMLButtonElement).disabled).toBe(false);
});

// PIN-10 (GEO.8)
it('gives each edit of the text to `onType`', () => {
  const onType = vi.fn();

  render(<AddressLookup onLookUp={vi.fn()} onPick={vi.fn()} onType={onType} />);
  type('Example Farm');
  expect(onType).toHaveBeenCalledWith('Example Farm');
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
