import type { ComponentProps } from 'react';

import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

import type { ResultGroup } from '@ks/app/components/overlays/types';

import { SearchBar } from '@ks/features/map/components/SearchBar';
import { personResult } from '@ks/lib/design/samples.mts';

// EXP-04
it('wraps a search input named "Search people and places" in a search form', () => {
  render(<SearchBar form='bar' />);

  const input = screen.getByRole('searchbox', {
    name: 'Search people and places',
  });

  const form = screen.getByRole('search');

  expect(input.getAttribute('type')).toBe('search');
  expect(input.getAttribute('aria-keyshortcuts')).toBe('/');
  expect(
    within(form)
      .getAllByRole('img', { hidden: true })
      .map(icon => icon.dataset.icon)
  ).toContain('search');
});

it('draws the bar as the Wordmark, a divider and the field, with a decorative icon', () => {
  render(<SearchBar form='bar' />);
  const bar = screen.getByRole('search');

  expect(within(bar).getByRole('presentation').getAttribute('alt')).toBe('');
  screen.getByText('KinScape');
  expect(
    screen.getByTestId('divider').matches('[aria-hidden="true"]:empty')
  ).toBe(true);
});

it('draws the pill as the named icon, the bare field and the account slot', () => {
  render(
    <SearchBar account={<button type='button'>Account</button>} form='pill' />
  );

  screen.getByRole('img', { name: 'KinScape' });
  expect(screen.queryByText('KinScape')).toBeNull();
  screen.getByRole('button', { name: 'Account' });
  expect(
    screen
      .getByRole('searchbox', { name: 'Search people and places' })
      .hasAttribute('aria-keyshortcuts')
  ).toBe(false);
});

// NFR-05
it('gives the form the look of its form', () => {
  const { unmount } = render(<SearchBar form='bar' />);

  expect(screen.getByRole('search').className).toBe('bar');
  unmount();
  render(<SearchBar form='pill' />);
  expect(screen.getByRole('search').className).toBe('pill');
});

// EXP-04
it('draws no list when it is asked to start open but has no results', () => {
  // The props type forbids this state, so the cast builds it on purpose.
  const props = { defaultOpen: true, form: 'bar' } as ComponentProps<
    typeof SearchBar
  >;

  render(<SearchBar {...props} />);

  expect(screen.queryByTestId('results')).toBeNull();
});

it('does not submit the page', () => {
  render(<SearchBar form='bar' />);

  expect(fireEvent.submit(screen.getByRole('search'))).toBe(false);
});

it('focuses the bar on "/" and leaves the pill alone', () => {
  const { unmount } = render(<SearchBar form='bar' />);

  fireEvent.keyDown(document.body, { key: '/' });

  expect(screen.getByRole('searchbox')).toHaveFocus();

  unmount();
  render(<SearchBar form='pill' />);
  fireEvent.keyDown(document.body, { key: '/' });

  expect(document.body).toHaveFocus();
});

it.each(['bar', 'pill'] as const)(
  'clears the %s on the first Esc and leaves it on the second',
  form => {
    const onChange = vi.fn();

    render(
      <SearchBar defaultValue='Kimberley' form={form} onChange={onChange} />
    );

    const input = screen.getByRole<HTMLInputElement>('searchbox');

    input.focus();

    expect(fireEvent.keyDown(input, { key: 'Escape' })).toBe(false);
    expect(input.value).toBe('');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input).toHaveFocus();

    fireEvent.keyDown(input, { key: 'Escape' });

    expect(input).not.toHaveFocus();
  }
);

it('ignores other keys', () => {
  render(<SearchBar defaultValue='Kimberley' form='bar' />);

  const input = screen.getByRole<HTMLInputElement>('searchbox');

  input.focus();
  fireEvent.keyDown(input, { key: 'a' });

  expect(input.value).toBe('Kimberley');
  expect(input).toHaveFocus();
});

const GROUPS: ResultGroup[] = [
  {
    heading: 'People',
    id: 'people',
    rows: ['Maria', 'Pieter'].map(name =>
      personResult(name, name, 'Rossouw', '1871', '1944')
    ),
  },
  {
    heading: 'Places',
    id: 'places',
    rows: [
      {
        id: 'Rosskop',
        kind: 'place' as const,
        props: { line: 'Hill · Natal', name: 'Rosskop' },
      },
    ],
  },
];

const withResults = (
  form: 'bar' | 'pill' = 'bar',
  props: {
    defaultOpen?: boolean;
    onBlur?: () => void;
    onChange?: () => void;
    results?: ResultGroup[];
  } = {}
) => {
  const onPick = vi.fn();

  render(
    <SearchBar
      defaultValue='Ross'
      empty='No people or places match'
      form={form}
      onPick={onPick}
      results={GROUPS}
      {...props}
    />
  );

  const input = screen.getByRole<HTMLInputElement>('combobox');

  input.focus();

  return { input, onPick };
};

// EXP-04, NFR-06
describe('with results', () => {
  it.each(['bar', 'pill'] as const)(
    'is a combobox in the %s, and a closed list shows no listbox',
    form => {
      const { input } = withResults(form);

      expect(input.getAttribute('aria-expanded')).toBe('false');
      expect(input.getAttribute('aria-autocomplete')).toBe('list');
      expect(input.hasAttribute('aria-controls')).toBe(false);
      expect(screen.queryByRole('listbox')).toBeNull();
      expect(screen.queryByRole('searchbox')).toBeNull();
    }
  );

  it('opens the list when the user types, and reads it as a listbox of options', () => {
    const { input } = withResults();

    fireEvent.change(input, { target: { value: 'Rosso' } });

    const list = screen.getByRole('listbox', { name: 'Search results' });

    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(input.getAttribute('aria-controls')).toBe(list.id);
    expect(within(list).getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('search')).toContainElement(list);
  });

  it('starts with the list open when asked', () => {
    withResults('bar', { defaultOpen: true });
    expect(screen.getAllByRole('option')).toHaveLength(3);
  });

  it('calls the onChange of the caller when the user types', () => {
    const onChange = vi.fn();
    const { input } = withResults('bar', { onChange });

    fireEvent.change(input, { target: { value: 'Rosso' } });
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('opens a closed list with Down, and Down twice then Enter picks the second row', () => {
    const { input, onPick } = withResults();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    const options = screen.getAllByRole('option');

    expect(input.getAttribute('aria-activedescendant')).toBe(options[1]!.id);
    expect(options[1]!.getAttribute('aria-selected')).toBe('true');
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false);
    expect(onPick).toHaveBeenCalledWith(GROUPS[0]!.rows[1]);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('makes the first row active when Down passes the last row', () => {
    const { input } = withResults();

    for (let press = 0; press < 4; press += 1) {
      fireEvent.keyDown(input, { key: 'ArrowDown' });
    }

    expect(input.getAttribute('aria-activedescendant')).toBe(
      screen.getAllByRole('option')[0]!.id
    );
  });

  it('picks the row that the user clicks, and closes the list', () => {
    const { input, onPick } = withResults();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.click(screen.getByText('Rosskop'));
    expect(onPick).toHaveBeenCalledWith(GROUPS[1]!.rows[0]);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('shows the "no match" line for no rows', () => {
    const { input } = withResults('bar', {
      results: [{ ...GROUPS[0]!, rows: [] }],
    });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('status').textContent).toBe(
      'No people or places match'
    );
    expect(input.hasAttribute('aria-activedescendant')).toBe(false);
  });

  it('closes the list on the first Esc and keeps the text, then clears it, then leaves', () => {
    const { input } = withResults();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(fireEvent.keyDown(input, { key: 'Escape' })).toBe(false);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(input.value).toBe('Ross');
    expect(input).toHaveFocus();

    expect(fireEvent.keyDown(input, { key: 'Escape' })).toBe(false);
    expect(input.value).toBe('');
    expect(input).toHaveFocus();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).not.toHaveFocus();
  });

  it('closes the list when the field loses focus', () => {
    const { input } = withResults();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.blur(input);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('calls the onBlur of the caller', () => {
    const onBlur = vi.fn();
    const { input } = withResults('bar', { onBlur });

    fireEvent.blur(input);
    expect(onBlur).toHaveBeenCalledOnce();
  });

  it('closes the list on a press outside the form, and not on a press on a row', () => {
    const { input } = withResults();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.pointerDown(screen.getByText('Rosskop'));
    expect(screen.getAllByRole('listbox')).toHaveLength(1);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('opens a closed list again when the user types', () => {
    const { input } = withResults();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.change(input, { target: { value: 'Rossou' } });
    expect(screen.getAllByRole('listbox')).toHaveLength(1);
  });

  it('caps the height of the pill list at the space above the bottom of the visual viewport (D4)', () => {
    vi.stubGlobal('visualViewport', null);
    vi.stubGlobal('innerHeight', 640);

    const { input } = withResults('pill');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(
      screen
        .getByTestId('results')
        .style.getPropertyValue('--results-max-height')
    ).toBe('640px');
    vi.unstubAllGlobals();
  });

  it('sets no maximum height on the bar list', () => {
    const { input } = withResults('bar');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(
      screen
        .getByTestId('results')
        .style.getPropertyValue('--results-max-height')
    ).toBe('');
  });

  it('keeps the first Esc from reaching the page, and lets the next one through', () => {
    const { input } = withResults();
    const onPage = vi.fn();

    document.addEventListener('keydown', onPage);
    onTestFinished(() => document.removeEventListener('keydown', onPage));
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onPage).toHaveBeenCalledTimes(1);
    expect(onPage.mock.calls[0][0].key).toBe('ArrowDown');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onPage).toHaveBeenCalledTimes(2);
  });

  it('leaves Down alone in a search with no results', () => {
    render(<SearchBar form='bar' />);

    const input = screen.getByRole('searchbox');

    expect(fireEvent.keyDown(input, { key: 'ArrowDown' })).toBe(true);
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

it('lets the first of two bars take "/"', () => {
  render(
    <>
      <SearchBar form='bar' />
      <SearchBar form='bar' />
    </>
  );

  fireEvent.keyDown(document.body, { key: '/' });

  expect(screen.getAllByRole('searchbox')[0]).toHaveFocus();
});
