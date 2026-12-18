import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ResultGroup } from '@ks/app/components/overlays/types';

import {
  optionId,
  SearchResults,
} from '@ks/app/components/overlays/SearchResults';
import { personResult } from '@ks/lib/design/samples.mts';

const people: ResultGroup = {
  heading: 'People',
  id: 'people',
  more: '3 more: type more letters',
  rows: [
    personResult('p1', 'Maria', 'Rossouw', '1871', '1944', {
      maidenName: 'Fourie',
    }),
    personResult('p2', 'Pieter', 'Rossouw', '1871', '1944'),
  ],
};
const places: ResultGroup = {
  heading: 'Places',
  id: 'places',
  rows: [
    {
      id: 'l1',
      kind: 'place',
      props: {
        also: 'Port Elizabeth',
        line: 'Town or city · Cape Colony',
        name: 'Gqeberha',
      },
    },
  ],
};

const list = (props: Partial<Parameters<typeof SearchResults>[0]> = {}) =>
  render(
    <SearchResults
      empty='No people or places match'
      groups={[people, places]}
      id='results'
      label='Search results'
      onPick={() => {}}
      {...props}
    />
  );

// EXP-04, NFR-06
describe('a group with no heading', () => {
  it('draws no heading and has no name', () => {
    list({ groups: [{ id: 'address', rows: places.rows }] });

    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByRole('group')).not.toHaveAttribute('aria-labelledby');
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });
});

// EXP-04, NFR-06
describe('the search results list', () => {
  it('is a listbox of named groups, each with its heading and then its rows', () => {
    list();
    expect(screen.getByRole('listbox', { name: 'Search results' }).id).toBe(
      'results'
    );
    expect(
      screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)
    ).toEqual(['People', 'Places']);
    expect(
      within(screen.getByRole('group', { name: 'People' })).getAllByRole(
        'option'
      )
    ).toHaveLength(2);
    expect(
      within(screen.getByRole('group', { name: 'Places' })).getAllByRole(
        'option'
      )
    ).toHaveLength(1);
  });

  it('puts the "more" line after the last row of its group', () => {
    list();

    const group = within(screen.getByRole('group', { name: 'People' }));
    const last = group.getAllByRole('option').at(-1)!;

    expect(
      last.compareDocumentPosition(group.getByRole('status')) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(group.getByRole('status').textContent).toBe(
      '3 more: type more letters'
    );
    expect(
      within(screen.getByRole('group', { name: 'Places' })).queryByRole(
        'status'
      )
    ).toBeNull();
  });

  it('shows only the "no match" line when no group has a row', () => {
    list({
      groups: [
        { ...people, rows: [] },
        { ...places, rows: [] },
      ],
    });
    expect(screen.queryByRole('group')).toBeNull();
    expect(screen.queryByRole('option')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe(
      'No people or places match'
    );
  });

  it('leaves out a group with no rows, with its heading', () => {
    list({ groups: [people, { ...places, rows: [] }] });
    expect(
      screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)
    ).toEqual(['People']);
    expect(screen.queryByRole('group', { name: 'Places' })).toBeNull();
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('draws a Person row as PickerRow draws it, with the maiden name', () => {
    list();
    expect(screen.getByText('née Fourie').tagName).toBe('SPAN');
    expect(screen.getByText('Rossouw, Maria').tagName).toBe('SPAN');
    expect(screen.getAllByText('1871 – 1944')).toHaveLength(2);
  });

  it('draws a Place row with "also {name}" and the second line', () => {
    list();
    expect(screen.getByText('also Port Elizabeth').tagName).toBe('SPAN');
    expect(screen.getByText('Town or city · Cape Colony').tagName).toBe('SPAN');
  });

  it('gives each option an id, and marks the active one with the hover look', () => {
    list({ activeId: optionId('results', 'p2') });

    const options = screen.getAllByRole('option');

    expect(options.map(option => option.id)).toEqual([
      'results-p1',
      'results-p2',
      'results-l1',
    ]);
    expect(options.map(option => option.getAttribute('aria-selected'))).toEqual(
      ['false', 'true', 'false']
    );
    expect(within(options[1]!).getByRole('button').dataset.state).toBe('hover');
    expect(
      within(options[0]!).getByRole('button').dataset.state
    ).toBeUndefined();
  });

  it('keeps the list and each row out of the tab order, for the field to drive', () => {
    list();
    expect(screen.getByRole('listbox').getAttribute('tabindex')).toBe('-1');
    expect(
      screen.getAllByRole('button').map(row => row.getAttribute('tabindex'))
    ).toEqual(['-1', '-1', '-1']);
  });

  it('picks the row that the user clicks', () => {
    const onPick = vi.fn();

    list({ onPick });
    fireEvent.click(screen.getByText('Rossouw, Pieter'));
    expect(onPick).toHaveBeenCalledWith(people.rows[1]);
    fireEvent.click(screen.getByText('Gqeberha'));
    expect(onPick).toHaveBeenLastCalledWith(places.rows[0]);
  });

  it('keeps the focus in the field when the user presses the list', () => {
    list();
    // `fireEvent` returns false when a handler called `preventDefault`.
    expect(fireEvent.mouseDown(screen.getByRole('listbox'))).toBe(false);
  });
});

// NFR-08
describe('the footer', () => {
  const footer = <a href='#credit'>Credit</a>;

  it('follows the listbox, outside it, so the options do not include it', () => {
    list({ footer });

    const listbox = screen.getByRole('listbox');
    const link = screen.getByRole('link', { name: 'Credit' });

    expect(listbox.contains(link)).toBe(false);
    expect(
      listbox.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    // The surface is the wrapper, so the listbox leaves its own.
    expect(listbox).toHaveClass('rows');
    expect(screen.getAllByRole('option')).toHaveLength(3);
  });

  it('keeps the focus in the field when the user presses the footer', () => {
    list({ footer });
    expect(fireEvent.mouseDown(screen.getByRole('link'))).toBe(false);
  });

  it('is left out of the "no match" list', () => {
    list({ footer, groups: [{ ...places, rows: [] }] });
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe(
      'No people or places match'
    );
  });

  it('adds no wrapper when there is no footer', () => {
    list();
    expect(screen.getByRole('listbox')).toHaveClass('list');
  });
});
