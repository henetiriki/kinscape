import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { PersonSummary } from '@ks/lib/domain/persons/types';

import {
  PersonField,
  PersonFieldList,
} from '@ks/features/people/components/PersonField';

const person = (
  id: string,
  given: string,
  extra: Partial<PersonSummary> = {}
) =>
  ({
    born: '1861',
    bornReading: 'In 1861',
    deceased: false,
    died: '1932',
    diedReading: 'In 1932',
    givenNames: given,
    id,
    maidenName: '',
    surname: 'Example',
    variants: [],
    ...extra,
  }) satisfies PersonSummary;

const PEOPLE = [
  person('1', 'Anna', { maidenName: 'Sample' }),
  person('2', 'Johan', { variants: ['Exemple'] }),
  person('3', 'Person'),
  person('4', 'Piet'),
  person('5', 'Zelda', { surname: 'Other' }),
];

const setup = (props: Partial<Parameters<typeof PersonField>[0]> = {}) => {
  const onChange = vi.fn();

  render(<PersonField onChange={onChange} people={PEOPLE} {...props} />);

  return {
    field: screen.getByRole('combobox', { name: 'Person' }) as HTMLInputElement,
    onChange,
  };
};

const type = (field: HTMLElement, text: string) =>
  fireEvent.change(field, { target: { value: text } });

const rows = () => screen.queryAllByRole('option');

/** Types "Exa", then picks the first row with Down and Enter. */
const pickFirst = (field: HTMLElement) => {
  type(field, 'Exa');
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  fireEvent.keyDown(field, { key: 'Enter' });
};

/** Dispatches a cancelable keydown and gives the event, so a test can read `defaultPrevented`. */
const dispatchKey = (field: HTMLElement, key: string) => {
  const keyDown = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key,
  });

  act(() => {
    field.dispatchEvent(keyDown);
  });

  return keyDown;
};

const rect = (left: number, bottom: number) =>
  ({ bottom, left, right: left + 280, top: bottom - 44 }) as DOMRect;

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    rect(40, 200)
  );
});

afterEach(() => vi.restoreAllMocks());

// PIN-01
it('opens a row per match when the user types', () => {
  const { field } = setup();

  expect(screen.queryByRole('listbox')).toBeNull();
  expect(field.getAttribute('aria-expanded')).toBe('false');
  type(field, 'Exa');
  expect(field.getAttribute('aria-expanded')).toBe('true');
  // Four of the five Persons match "Exa". The list holds every row; the height test below limits the view to three.
  expect(rows()).toHaveLength(4);
  expect(screen.getByRole('listbox').getAttribute('aria-label')).toBe('People');
});

it('shows the spelling variant that matched', () => {
  const { field } = setup();

  type(field, 'Exemple');
  expect(rows()).toHaveLength(1);
  within(rows()[0]).getByText(/Exemple/);
});

it('shows the no-match notice, and no row', () => {
  const { field } = setup();

  type(field, 'Zzz');
  expect(rows()).toHaveLength(0);
  screen.getByText('No one matches “Zzz”');
  screen.getByText('Check the spelling, or add the person to the Tree first.');
  fireEvent.keyDown(field, { key: 'Enter' });
  screen.getByRole('listbox');
});

it('opens the notice on Down when no Person matches, with no active row', () => {
  const { field } = setup();

  type(field, 'Zzz');
  fireEvent.keyDown(field, { key: 'Escape' });
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  screen.getByRole('listbox');
  expect(field.getAttribute('aria-activedescendant')).toBeNull();
});

it('opens the list on Down in a closed field, with the first row active', () => {
  const { field } = setup();

  fireEvent.keyDown(field, { key: 'ArrowDown' });
  expect(rows().length).toBeGreaterThan(0);
  expect(field.getAttribute('aria-activedescendant')).toBe(rows()[0].id);
  expect(rows()[0].getAttribute('aria-selected')).toBe('true');
});

it('opens the list on Up in a closed field, with the last row active', () => {
  const { field } = setup();

  fireEvent.keyDown(field, { key: 'ArrowUp' });
  expect(field.getAttribute('aria-activedescendant')).toBe(rows().at(-1)!.id);
});

it('moves the active row with Down and Up, and keeps the focus in the field', () => {
  const { field } = setup();

  field.focus();
  type(field, 'Exa');
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  expect(field.getAttribute('aria-activedescendant')).toBe(rows()[0].id);
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  expect(field.getAttribute('aria-activedescendant')).toBe(rows()[1].id);
  fireEvent.keyDown(field, { key: 'ArrowUp' });
  expect(field.getAttribute('aria-activedescendant')).toBe(rows()[0].id);
  fireEvent.keyDown(field, { key: 'ArrowUp' });
  expect(field.getAttribute('aria-activedescendant')).toBe(rows().at(-1)!.id);
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  expect(field.getAttribute('aria-activedescendant')).toBe(rows()[0].id);
  expect(field).toHaveFocus();
});

it('picks the active row on Enter, fills the field and prevents the default', () => {
  const { field, onChange } = setup();

  type(field, 'Exa');
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  fireEvent.keyDown(field, { key: 'ArrowDown' });

  const keyDown = dispatchKey(field, 'Enter');

  expect(keyDown.defaultPrevented).toBe(true);
  expect(onChange).toHaveBeenCalledWith(PEOPLE[1]);
  expect(field.value).toBe('Johan Example');
  expect(screen.queryByRole('listbox')).toBeNull();
});

it('lets Enter through when no row is active', () => {
  const { field, onChange } = setup();

  type(field, 'Exa');

  const keyDown = dispatchKey(field, 'Enter');

  expect(keyDown.defaultPrevented).toBe(false);
  expect(onChange).not.toHaveBeenCalled();
});

it('closes the list on Esc, stops and prevents the event, and keeps the text', () => {
  const { field } = setup();

  type(field, 'Exa');

  const outer = vi.fn();

  document.body.addEventListener('keydown', outer);

  const keyDown = dispatchKey(field, 'Escape');

  document.body.removeEventListener('keydown', outer);
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(field.value).toBe('Exa');
  expect(outer).not.toHaveBeenCalled();
  // A listener on `document` is on the same node as React's, so only this flag keeps the panel open.
  expect(keyDown.defaultPrevented).toBe(true);
});

it('lets Esc and other keys through when the list is closed', () => {
  const { field } = setup();
  const outer = vi.fn();

  document.body.addEventListener('keydown', outer);
  fireEvent.keyDown(field, { key: 'Escape' });
  fireEvent.keyDown(field, { key: 'a' });
  document.body.removeEventListener('keydown', outer);
  expect(outer).toHaveBeenCalledTimes(2);
});

it('picks a row on a click, and a press on a row keeps the focus in the field', () => {
  const { field, onChange } = setup();

  field.focus();
  type(field, 'Exa');

  const press = new MouseEvent('mousedown', {
    bubbles: true,
    cancelable: true,
  });

  act(() => {
    rows()[2].dispatchEvent(press);
  });
  expect(press.defaultPrevented).toBe(true);
  fireEvent.click(within(rows()[2]).getByRole('button'));
  expect(onChange).toHaveBeenCalledWith(PEOPLE[2]);
  expect(field.value).toBe('Person Example');
});

it('clears the pick and opens the list when the user types after a pick', () => {
  const { field, onChange } = setup();

  pickFirst(field);
  expect(screen.queryByRole('listbox')).toBeNull();
  onChange.mockClear();
  type(field, 'Person Exampl');
  expect(onChange).toHaveBeenCalledExactlyOnceWith(undefined);
  screen.getByRole('listbox');
});

it('starts with a given Person picked and the list closed', () => {
  const { field, onChange } = setup({ defaultPerson: PEOPLE[0] });

  expect(field.value).toBe('Anna Example');
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});

it('closes the list on a press outside, and keeps the text and the pick', () => {
  const { field, onChange } = setup();

  pickFirst(field);
  expect(field.value).toBe('Anna Example');
  onChange.mockClear();
  // Down opens the list again with no typing, so the pick stays.
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  fireEvent.mouseDown(within(rows()[0]).getByRole('button'));
  screen.getByRole('listbox');
  fireEvent.mouseDown(document.body);
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(field.value).toBe('Anna Example');
  expect(onChange).not.toHaveBeenCalled();
});

it('ignores a press inside the field, and closes the list when the focus leaves', () => {
  const { field } = setup();

  field.focus();
  type(field, 'Exa');
  fireEvent.mouseDown(field);
  screen.getByRole('listbox');
  fireEvent.blur(field);
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(field.value).toBe('Exa');
});

it('opens the list again when a closed field gets a key that types', () => {
  const { field } = setup();

  type(field, 'Exa');
  fireEvent.keyDown(field, { key: 'Escape' });
  expect(screen.queryByRole('listbox')).toBeNull();
  type(field, 'Exam');
  screen.getByRole('listbox');
});

it('places the list 4px under the field box, on its left edge, and follows a resize', () => {
  const { field } = setup();

  type(field, 'Exa');

  const list = () => screen.getByRole('listbox') as HTMLElement;

  expect(list().style.left).toBe('40px');
  expect(list().style.top).toBe('204px');
  vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockReturnValue(
    rect(10, 100)
  );
  fireEvent(window, new Event('resize'));
  expect(list().style.left).toBe('10px');
  expect(list().style.top).toBe('104px');
});

// PIN-01: the list sits in the body, so it counts above the date dock.
it('renders the list in the document body, outside the field', () => {
  const { field } = setup();

  type(field, 'Exa');

  const list = screen.getByRole('listbox');

  // eslint-disable-next-line testing-library/no-node-access -- the test checks where the list sits in the DOM tree
  expect(list.parentElement).toBe(document.body);
  // eslint-disable-next-line testing-library/no-node-access -- the test checks where the list sits in the DOM tree
  expect(field.closest('div')!.contains(list)).toBe(false);
});

// PIN-01
it('closes the list when something outside it scrolls, and not when the list scrolls', () => {
  const { field } = setup();

  type(field, 'Exa');
  fireEvent.scroll(screen.getByRole('listbox'));
  screen.getByRole('listbox');
  fireEvent.scroll(document.body);
  expect(screen.queryByRole('listbox')).toBeNull();
});

// NFR-05
it('keeps the list open when the input scrolls its own text', () => {
  const { field } = setup();

  type(field, 'Exa');
  fireEvent.scroll(field);
  screen.getByRole('listbox');
  fireEvent.scroll(document);
  expect(screen.queryByRole('listbox')).toBeNull();
});

it('stops following the page when the list closes', () => {
  const { field } = setup();
  const remove = vi.spyOn(window, 'removeEventListener');

  type(field, 'Exa');
  fireEvent.keyDown(field, { key: 'Escape' });
  expect(remove.mock.calls.map(([name]) => name)).toEqual(
    expect.arrayContaining(['resize', 'scroll'])
  );
});

it('passes the error and the required state to the text field', () => {
  const { field } = setup({ error: 'Choose a person.' });

  expect(field.getAttribute('aria-required')).toBe('true');
  expect(field.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByRole('alert').textContent).toBe('Choose a person.');
  expect(field.getAttribute('aria-autocomplete')).toBe('list');
});

it('draws the focus look from a state prop', () => {
  setup({ state: 'focus' });
  expect(screen.getByTestId('field-box').dataset.state).toBe('focus');
});

// A row with a note is 58px, so a max-height of three rows would cut the third.
it('limits the list height to its first three rows', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(50);

  const { field } = setup();

  type(field, 'Exa');
  expect((screen.getByRole('listbox') as HTMLElement).style.maxHeight).toBe(
    'calc(150px + 2 * var(--space-inset-2xs))'
  );
  type(field, 'Exemple');
  expect((screen.getByRole('listbox') as HTMLElement).style.maxHeight).toBe(
    'calc(50px + 2 * var(--space-inset-2xs))'
  );
  type(field, 'Zzz');
  expect((screen.getByRole('listbox') as HTMLElement).style.maxHeight).toBe('');
});

it('scrolls the list to keep the active row in view', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(50);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
  // The scroll code reads only the active row, so the offset follows the active row.
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(() => {
    const { id } = screen.getByRole('option', { selected: true });

    if (id.endsWith('-3')) return 200;

    return id.endsWith('-1') ? 0 : 50;
  });

  const { field } = setup();

  type(field, 'Exa');

  const list = screen.getByRole('listbox');

  fireEvent.keyDown(field, { key: 'ArrowDown' });
  expect(list.scrollTop).toBe(0);
  // The list is Anna, Johan, Person, Piet: Person (id 3) sits at 200 and ends at 250.
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  expect(list.scrollTop).toBe(150);
  // Back to Johan, at 50: the top of the row is above the view.
  fireEvent.keyDown(field, { key: 'ArrowUp' });
  expect(list.scrollTop).toBe(50);
});

it('sets no height limit when the rows have no height yet', () => {
  const { field } = setup();

  type(field, 'Exa');
  expect((screen.getByRole('listbox') as HTMLElement).style.maxHeight).toBe('');
});

it('draws the list part with a given row active, and the notice with no row', () => {
  const onPick = vi.fn();
  const { rerender } = render(
    <PersonFieldList
      activeId='list-2'
      id='list'
      onPick={onPick}
      query='Exa'
      rows={[
        { person: PEOPLE[0], variant: undefined },
        { person: PEOPLE[1], variant: 'Exemple' },
      ]}
    />
  );

  expect(rows()).toHaveLength(2);
  expect(rows()[0].id).toBe('list-1');
  expect(rows()[0].getAttribute('aria-selected')).toBe('false');
  expect(rows()[1].getAttribute('aria-selected')).toBe('true');
  expect(within(rows()[1]).getByRole('button').getAttribute('data-state')).toBe(
    'focus'
  );
  fireEvent.click(within(rows()[1]).getByRole('button'));
  expect(onPick).toHaveBeenCalledWith(PEOPLE[1]);
  rerender(
    <PersonFieldList id='list' onPick={onPick} query=' Zzz ' rows={[]} />
  );
  screen.getByText('No one matches “Zzz”');
});

// PIN-01
it('marks only the active row with the focus look, and keeps each row out of the tab order', () => {
  render(
    <PersonFieldList
      activeId='list-2'
      id='list'
      onPick={vi.fn()}
      query='Exa'
      rows={[
        { person: PEOPLE[0], variant: undefined },
        { person: PEOPLE[1], variant: undefined },
      ]}
    />
  );

  const buttons = rows().map(row => within(row).getByRole('button'));

  expect(buttons[0].getAttribute('data-state')).toBeNull();
  expect(buttons[1].getAttribute('data-state')).toBe('focus');
  expect(buttons.map(button => button.getAttribute('tabindex'))).toEqual([
    '-1',
    '-1',
  ]);
});

// PIN-01
it('marks an empty list and a fixed list, and keeps the list out of the tab order', () => {
  const onPick = vi.fn();
  const { rerender } = render(
    <PersonFieldList
      id='list'
      onPick={onPick}
      place={{ left: 1, top: 2 }}
      query='Exa'
      rows={[{ person: PEOPLE[0], variant: undefined }]}
    />
  );
  const list = () => screen.getByRole('listbox');

  expect(list().getAttribute('data-empty')).toBeNull();
  expect(list().getAttribute('data-fixed')).toBe('true');
  expect(list().getAttribute('tabindex')).toBe('-1');

  rerender(<PersonFieldList id='list' onPick={onPick} query='Zzz' rows={[]} />);

  expect(list().getAttribute('data-empty')).toBe('true');
  expect(list().getAttribute('data-fixed')).toBeNull();
});

// PIN-01
it('closes the list after a click on a row', () => {
  const { field } = setup();

  type(field, 'Exa');
  fireEvent.click(within(rows()[0]).getByRole('button'));

  expect(screen.queryByRole('listbox')).toBeNull();
});

// PIN-01
it('clears the pick once: a second key after the pick does not call onChange again', () => {
  const { field, onChange } = setup();

  type(field, 'Exa');
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  fireEvent.keyDown(field, { key: 'Enter' });
  onChange.mockClear();
  type(field, 'Anna Exampl');
  type(field, 'Anna Examp');

  expect(onChange).toHaveBeenCalledExactlyOnceWith(undefined);
});

// PIN-01
it('listens to the page only while the list is open', () => {
  const onWindow = vi.spyOn(window, 'addEventListener');
  const onDocument = vi.spyOn(document, 'addEventListener');
  const { field } = setup();
  const names = (spy: typeof onWindow) => spy.mock.calls.map(([name]) => name);

  expect(names(onWindow)).not.toContain('resize');
  expect(names(onWindow)).not.toContain('scroll');
  expect(names(onDocument)).not.toContain('mousedown');
  expect(HTMLElement.prototype.getBoundingClientRect).not.toHaveBeenCalled();

  type(field, 'Exa');

  expect(names(onWindow)).toEqual(expect.arrayContaining(['resize', 'scroll']));
  expect(names(onDocument)).toContain('mousedown');
});

// PIN-01
it('turns spell checking off in the field', () => {
  const { field } = setup();

  expect(field.getAttribute('spellcheck')).toBe('false');
});
