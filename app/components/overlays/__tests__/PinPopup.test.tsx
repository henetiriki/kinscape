import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import {
  Floating,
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

// EXP-04. Data is synthetic.
it('draws the Place name as a link that calls onOpen, between the dates and the address', () => {
  const onOpen = vi.fn();

  show({ place: { name: 'Port Elizabeth', onOpen, span: '1820–2021' } });
  fireEvent.click(screen.getByRole('button', { name: 'Port Elizabeth' }));

  expect(onOpen).toHaveBeenCalledOnce();
  expect(
    follows(
      screen.getByText('FROM 1890 TO 1905'),
      screen.getByRole('button', { name: 'Port Elizabeth' })
    )
  ).toBe(true);
  expect(
    follows(
      screen.getByRole('button', { name: 'Port Elizabeth' }),
      screen.getByText('Address as recorded')
    )
  ).toBe(true);
  expect(screen.getByText('1820–2021').className).toContain('small');
});

// EXP-05
it.each(['floating', 'inline'] as const)(
  'draws the name as a link that calls onName, in the %s form',
  form => {
    const onName = vi.fn();

    show({ form, onName });
    fireEvent.click(screen.getByRole('button', { name: 'Example Person' }));

    expect(onName).toHaveBeenCalledOnce();
  }
);

// EXP-05
it('draws the name as plain text in the sheet form', () => {
  show({ form: 'sheet', onName: vi.fn() });
  screen.getByText('Example Person');
  expect(screen.queryByRole('button', { name: 'Example Person' })).toBeNull();
});

it('draws the name as plain text with no onName', () => {
  show();
  expect(screen.queryByRole('button', { name: 'Example Person' })).toBeNull();
});

// EXP-04
it('draws the Place name as plain text with no onOpen', () => {
  show({ place: { name: 'Port Elizabeth', span: '1820–2021' } });

  screen.getByText('Port Elizabeth');
  expect(screen.queryByRole('button', { name: 'Port Elizabeth' })).toBeNull();
  expect(screen.getByText('1820–2021').className).toContain('small');
});

// EXP-04
it('draws "Name this place" as a link when the Place has no name and onOpen', () => {
  const onOpen = vi.fn();

  show({ place: { onOpen } });
  fireEvent.click(screen.getByRole('button', { name: 'Name this place' }));

  expect(onOpen).toHaveBeenCalledOnce();
});

// EXP-04
it('draws no Place line with no name and no onOpen, or with no place', () => {
  const { container: bare } = show();
  const { container: unnamed } = show({ place: {} });

  expect(unnamed.innerHTML).toBe(bare.innerHTML);
  expect(screen.queryByText('Name this place')).toBeNull();
});

// EXP-04
it.each(['loading', 'failed'] as const)(
  'draws no Place line in the %s state',
  state => {
    show({ place: { name: 'Port Elizabeth' }, state });

    expect(screen.queryByText('Port Elizabeth')).toBeNull();
  }
);

// EXP-04
it('shows the Place line of a placed popup', () => {
  render(
    <PlacedPinPopup
      event='birth'
      name='Example Person'
      place={{ name: 'Port Elizabeth' }}
      reading='In 1890'
      recorded='1890'
      state='loaded'
      x={1}
      y={2}
    />
  );

  expect(screen.getByText('Port Elizabeth').textContent).toBe('Port Elizabeth');
});

// EXP-04
it('draws no span line without a span, and none without a name', () => {
  const { unmount } = show({ place: { name: 'Port Elizabeth' } });

  /* eslint-disable testing-library/no-node-access -- the test counts the lines of the Place box */
  const box = screen.getByText('Port Elizabeth').parentElement;

  expect(box?.children).toHaveLength(1);
  /* eslint-enable testing-library/no-node-access */

  unmount();
  show({ place: { onOpen: vi.fn(), span: '1820–2021' } });

  screen.getByRole('button', { name: 'Name this place' });
  expect(screen.queryByText('1820–2021')).toBeNull();
});

// NFR-05
it('marks no loaded or failed form busy', () => {
  const { unmount } = show();

  expect(screen.getByRole('dialog').hasAttribute('aria-busy')).toBe(false);
  expect(screen.queryAllByTestId('loading-bar')).toHaveLength(0);

  unmount();
  show({ form: 'sheet' });

  expect(screen.getByRole('region').hasAttribute('aria-busy')).toBe(false);
});

// NFR-05
it('marks a floating frame busy only when loading is set', () => {
  const { rerender } = render(
    <Floating label='Details'>
      <p>Body</p>
    </Floating>
  );

  expect(screen.getByRole('dialog').hasAttribute('aria-busy')).toBe(false);

  rerender(
    <Floating label='Details' loading>
      <p>Body</p>
    </Floating>
  );

  expect(screen.getByRole('dialog').getAttribute('aria-busy')).toBe('true');
});

// PIN-10
it('puts the pointer of a floating frame on the left edge, or draws none', () => {
  const { rerender } = render(
    <Floating label='Details' pointer='left'>
      <p>Body</p>
    </Floating>
  );

  expect(screen.getByRole('dialog').dataset.pointer).toBe('left');
  expect(screen.getByTestId('pointer')).toBeTruthy();

  rerender(
    <Floating label='Details' pointer='none'>
      <p>Body</p>
    </Floating>
  );
  expect(screen.queryByTestId('pointer')).toBeNull();
});

// NFR-05
it('ignores Esc without onClose', () => {
  const errors = vi.fn();
  const record = (event: ErrorEvent) => {
    event.preventDefault();
    errors(event.error);
  };

  show();
  window.addEventListener('error', record);
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  window.removeEventListener('error', record);

  expect(errors).not.toHaveBeenCalled();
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

const LINE = 'Place inferred from Birth, about 1850';
const give = { name: 'Give a place, Residence, in 1901' };
const inferredProps = {
  event: 'residence',
  inferred: { from: 'Birth, about 1850', onGive: vi.fn() },
  reading: 'In 1901',
  recorded: '1901',
} as const;

// PIN-05
it('reads "Place inferred from {from}" with no chain, span or Place link, and no add or edit', () => {
  show({
    ...inferredProps,
    chain: <p>Chain row</p>,
    place: { name: 'Farm Example', onOpen: vi.fn(), span: 'since 1850' },
  });

  screen.getByText(LINE);
  expect(screen.queryByText('Chain row')).toBeNull();
  expect(screen.queryByText('Farm Example')).toBeNull();
  expect(screen.queryByText('since 1850')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add a pin here' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
});

// PIN-10
it('names "Give a place" with the event type and the reading, and calls onGive on a press', () => {
  const onGive = vi.fn();

  show({ ...inferredProps, inferred: { from: 'Birth, about 1850', onGive } });
  fireEvent.click(screen.getByRole('button', give));

  expect(onGive).toHaveBeenCalledTimes(1);
});

// PIN-10
it('puts "Give a place" under the line', () => {
  show(inferredProps);

  expect(
    screen
      .getByText(LINE)
      .compareDocumentPosition(screen.getByRole('button', give)) &
      Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
});

// PIN-10
it('draws the line as plain text, with no link, when there is no onGive', () => {
  show({ ...inferredProps, inferred: { from: 'Birth, about 1850' } });

  screen.getByText(LINE);
  expect(screen.queryByRole('button', give)).toBeNull();
});

// PIN-05
it('keeps "Give a place" and draws no line, when it has no name of the Pin that gave the Place', () => {
  show({
    ...inferredProps,
    chain: <p>Chain row</p>,
    inferred: { onGive: vi.fn() },
  });

  expect(screen.queryByText(/^Place inferred/)).toBeNull();
  expect(screen.queryByText('Chain row')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  screen.getByRole('button', give);
});

// NFR-05
it('draws the line as plain text, with no link, in the sheet form', () => {
  show({ ...inferredProps, form: 'sheet' });

  screen.getByText(LINE);
  expect(screen.queryByRole('button', give)).toBeNull();
});

// NFR-05
it('draws the line with no link, in the inline form', () => {
  show({ ...inferredProps, form: 'inline' });

  screen.getByText(LINE);
  expect(screen.queryByRole('button', give)).toBeNull();
});

// PIN-10
it('draws no line, no link, no chain bars and no action row while loading', () => {
  show({ ...inferredProps, chain: <p>Chain row</p>, state: 'loading' });

  expect(screen.queryByText(LINE)).toBeNull();
  expect(screen.queryByRole('button', give)).toBeNull();
  expect(screen.queryByText('Chain row')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add a pin here' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
});

// PIN-10
it('draws no line and no link when failed, and keeps "Try again"', () => {
  show({ ...inferredProps, state: 'failed' });

  expect(screen.queryByText(LINE)).toBeNull();
  expect(screen.queryByRole('button', give)).toBeNull();
  screen.getByRole('button', { name: 'Try again' });
});
