import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import {
  PhoneNote,
  PinPopup,
  PlacedPinPopup,
} from '@ks/app/components/overlays/PinPopup';

const show = (props: Partial<Parameters<typeof PinPopup>[0]> = {}) =>
  render(
    <PinPopup
      address='Farm Example, district Example'
      event='residence'
      form='floating'
      name='Example Person'
      reading='From 1890 to 1905'
      recorded='FROM 1890 TO 1905'
      state='loaded'
      {...props}
    />
  );

// PIN-02
it('shows the event type, name, both date lines and the address when loaded', () => {
  show();

  screen.getByRole('dialog', { name: 'Pin details' });
  expect(screen.getByText('Residence').textContent).toBe('Residence');
  screen.getByRole('heading', { level: 3, name: 'Example Person' });
  expect(screen.getByText('From 1890 to 1905').textContent).toBe(
    'From 1890 to 1905'
  );
  expect(screen.getByText('FROM 1890 TO 1905').textContent).toBe(
    'FROM 1890 TO 1905'
  );
  expect(screen.getByText('Address as recorded').textContent).toBe(
    'Address as recorded'
  );
  screen.getByText('Farm Example, district Example');
  const glyph = screen
    .getAllByRole('img', { hidden: true })
    .find(icon => icon.dataset.event === 'residence');

  expect(glyph?.getAttribute('aria-hidden')).toBe('true');
});

const follows = (first: HTMLElement, second: HTMLElement) =>
  Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
  );

// PIN-05. Data is synthetic.
it.each(['floating', 'inline', 'sheet'] as const)(
  'puts the chain after the address box and before the phone note in the %s form',
  form => {
    show({ chain: <p>Chain node</p>, form });

    const chain = screen.getByText('Chain node');

    expect(
      follows(screen.getByText('Farm Example, district Example'), chain)
    ).toBe(true);
    expect(
      follows(
        chain,
        screen.queryByText(/Look-up only on a phone/) ??
          screen.getByRole('button', { name: 'Add a pin here' })
      )
    ).toBe(true);
  }
);

// PIN-05
it('puts the chain of a placed popup after the address box', () => {
  render(
    <PlacedPinPopup
      address='Farm Example, district Example'
      chain={<p>Chain node</p>}
      event='residence'
      name='Example Person'
      reading='From 1890 to 1905'
      recorded='FROM 1890 TO 1905'
      state='loaded'
      x={1}
      y={2}
    />
  );
  expect(
    follows(
      screen.getByText('Farm Example, district Example'),
      screen.getByText('Chain node')
    )
  ).toBe(true);
});

// PIN-05
it('draws no chain in the failed state', () => {
  show({ chain: <p>Chain node</p>, state: 'failed' });

  expect(screen.queryByText('Chain node')).toBeNull();
});

// PIN-05
it('draws the same popup with no chain', () => {
  const { container: bare } = show();
  const { container: empty } = show({ chain: null });

  expect(empty.innerHTML).toBe(bare.innerHTML);
});

it('shows a note for an address that is empty', () => {
  show({ address: '' });

  expect(screen.getByText('No address recorded').textContent).toBe(
    'No address recorded'
  );
});

// PIN-02: the Pin of the map holds the event type and both date lines
it('shows the event type and both date lines with bars in place of the name and address while loading', () => {
  show({
    address: undefined,
    name: undefined,
    state: 'loading',
  });

  expect(screen.getByText('Residence').textContent).toBe('Residence');
  expect(screen.getByText('From 1890 to 1905').textContent).toBe(
    'From 1890 to 1905'
  );
  expect(screen.getByText('FROM 1890 TO 1905').textContent).toBe(
    'FROM 1890 TO 1905'
  );
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.getAllByTestId('loading-bar')).toHaveLength(2);
});

it('marks each form busy while loading, and no form busy otherwise', () => {
  const { rerender } = render(
    <PinPopup
      event='residence'
      reading='In 1890'
      recorded='1890'
      state='loading'
    />
  );

  expect(screen.getByRole('dialog').getAttribute('aria-busy')).toBe('true');
  rerender(
    <PinPopup
      event='residence'
      form='sheet'
      reading='In 1890'
      recorded='1890'
      state='loading'
    />
  );
  expect(screen.getByRole('region').getAttribute('aria-busy')).toBe('true');
  rerender(
    <PinPopup
      event='residence'
      form='inline'
      reading='In 1890'
      recorded='1890'
      state='loading'
    />
  );
  expect(screen.getByRole('group').getAttribute('aria-busy')).toBe('true');
  rerender(
    <PinPopup
      event='residence'
      form='inline'
      name='A B'
      reading='In 1890'
      recorded='1890'
      state='loaded'
    />
  );
  expect(screen.getByRole('group').hasAttribute('aria-busy')).toBe(false);
});

it('disables "Add a pin here" and "Edit" while loading', () => {
  show({ address: undefined, name: undefined, state: 'loading' });

  expect(
    (
      screen.getByRole('button', {
        name: 'Add a pin here',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  expect(
    (screen.getByRole('button', { name: 'Edit' }) as HTMLButtonElement).disabled
  ).toBe(true);
});

it('shows an error alert and "Try again" when failed, and asks again on a press', () => {
  const onRetry = vi.fn();

  show({ address: undefined, name: undefined, onRetry, state: 'failed' });

  expect(screen.getByRole('alert').textContent).toContain(
    "Couldn't load this Pin"
  );
  expect(screen.getByText('From 1890 to 1905').textContent).toBe(
    'From 1890 to 1905'
  );
  expect(screen.queryByText('Address as recorded')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(onRetry).toHaveBeenCalledTimes(1);
});

// PIN-01
it('calls onAddHere from "Add a pin here"', () => {
  const onAddHere = vi.fn();

  show({ onAddHere });
  fireEvent.click(screen.getByRole('button', { name: 'Add a pin here' }));
  expect(onAddHere).toHaveBeenCalledOnce();
});

// PIN-02
it('calls onEdit from "Edit"', () => {
  const onEdit = vi.fn();

  show({ onEdit });
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  expect(onEdit).toHaveBeenCalledOnce();
});

// NFR-05
it('has "Add a pin here" and "Edit" on a desktop, and neither on a phone', () => {
  const { unmount } = show();

  screen.getByRole('button', { name: 'Add a pin here' });
  screen.getByRole('button', { name: 'Edit' });

  unmount();
  show({ form: 'sheet' });

  expect(screen.queryByRole('button', { name: 'Add a pin here' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  expect(
    screen.getByText(
      'Look-up only on a phone. Add people and pins on a tablet or computer.'
    ).textContent
  ).toBe(
    'Look-up only on a phone. Add people and pins on a tablet or computer.'
  );
});

it('draws the sheet as a labelled region with a handle, and the failed sheet has "Try again"', () => {
  show({ form: 'sheet', state: 'failed' });

  expect(
    screen.getByRole('region', { name: 'Pin details, failed' })
  ).toBeVisible();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
});

it('names the sheet by its state', () => {
  show({ form: 'sheet' });

  expect(
    screen.getByRole('region', { name: 'Pin details, loaded' })
  ).toBeVisible();
});

it('draws the inline form as a group with no handle, for the date sheet', () => {
  show({ form: 'inline' });

  screen.getByRole('group', { name: 'Pin details' });
  // The note is a sibling of the group, at the foot of the sheet.
  expect(
    screen.getByRole('group').contains(screen.getByText(/^Look-up only/))
  ).toBe(false);
  expect(screen.queryByRole('region')).toBeNull();
  expect(screen.queryByTestId('handle')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
});

it('closes on the Close button and on Esc', () => {
  const onClose = vi.fn();

  show({ onClose });
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'a' });

  expect(onClose).toHaveBeenCalledTimes(2);
});

it('closes the sheet from its Close button', () => {
  const onClose = vi.fn();

  show({ form: 'sheet', onClose });
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));

  expect(onClose).toHaveBeenCalledTimes(1);
});

it('shows the Pin in a popup at a point', () => {
  render(
    <PlacedPinPopup
      address='Farm Example'
      event='birth'
      name='Example Person'
      reading='In 1890'
      recorded='1890'
      state='loaded'
      x={120}
      y={80}
    />
  );

  expect(screen.getByText('Birth').textContent).toBe('Birth');
});

// NFR-05
it('draws the phone note alone, at the foot on request', () => {
  const { rerender } = render(<PhoneNote />);
  const text =
    'Look-up only on a phone. Add people and pins on a tablet or computer.';

  expect(screen.getByText(text).hasAttribute('data-place')).toBe(false);

  rerender(<PhoneNote foot />);

  expect(screen.getByText(text).getAttribute('data-place')).toBe('foot');
});
