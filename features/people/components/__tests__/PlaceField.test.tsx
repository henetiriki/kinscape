import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type { NamedPlace } from '@ks/lib/domain/places/types.ts';

import { PlaceField } from '@ks/features/people/components/PlaceField';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

const place = (
  n: number,
  name: string,
  precision: NamedPlace['precision'] = 'farm'
): NamedPlace => ({
  id: `place-${n}` as PlaceId,
  latitude: -29,
  longitude: 26,
  names: [{ name }],
  precision,
  version: 1,
});

const PLACES = [
  place(1, 'Rietfontein'),
  place(2, 'Rietkuil'),
  place(3, 'Rietvlei', 'town'),
  place(4, 'Zandfontein'),
];

const MORE = Array.from({ length: 7 }, (_, index) =>
  place(10 + index, `Riet ${index}`)
);

const setup = (
  places: NamedPlace[] = PLACES,
  props: Partial<Parameters<typeof PlaceField>[0]> = {}
) => {
  const onPick = vi.fn();
  const Harness = () => {
    const [text, setText] = useState('');

    return (
      <PlaceField
        day={toDay('1901-06-14')}
        onPick={(picked, name) => {
          onPick(picked.id, name);
          setText(name);
        }}
        onType={setText}
        places={places}
        polity={() => 'Cape Colony'}
        text={text}
        {...props}
      />
    );
  };

  render(<Harness />);

  return {
    field: screen.getByRole('combobox', {
      name: 'Place name',
    }) as HTMLInputElement,
    onPick,
  };
};

const type = (field: HTMLElement, text: string) =>
  fireEvent.change(field, { target: { value: text } });

const rows = () => screen.queryAllByRole('option');

// EXP-04, PIN-01
it('lists a matching Place with its precision and Polity', () => {
  const { field } = setup();

  expect(screen.queryByRole('listbox')).toBeNull();
  expect(field.getAttribute('placeholder')).toBe('Search or name a place');
  type(field, 'Riet');
  expect(field.getAttribute('aria-expanded')).toBe('true');
  expect(rows()).toHaveLength(3);
  within(rows()[0]!).getByText('Rietfontein');
  within(rows()[0]!).getByText('Farm · Cape Colony');
  within(rows()[2]!).getByText('Town or city · Cape Colony');
  expect(screen.getByRole('listbox').getAttribute('aria-label')).toBe('Places');
});

it('shows 5 rows and the "more" line', () => {
  const { field } = setup(MORE);

  type(field, 'Riet');
  expect(rows()).toHaveLength(5);
  screen.getByText('2 more: type more letters');
});

it('says "No places match" for no match', () => {
  const { field } = setup();

  type(field, 'Zzz');
  expect(rows()).toHaveLength(0);
  screen.getByText('No places match');
});

it('says "No places match" for a Tree with no named Places', () => {
  const { field } = setup([]);

  type(field, 'Riet');
  expect(screen.getByText('No places match')).toBeInstanceOf(HTMLElement);
});

it('closes the list for an empty text', () => {
  const { field } = setup();

  type(field, 'Riet');
  type(field, '  ');
  expect(screen.queryByRole('listbox')).toBeNull();
});

it('picks a row with a press, gives the name of the row and closes the list', () => {
  const { field, onPick } = setup();

  type(field, 'riet');
  fireEvent.click(within(rows()[1]!).getByRole('button'));
  expect(onPick).toHaveBeenCalledWith('place-2', 'Rietkuil');
  expect(field.value).toBe('Rietkuil');
  expect(screen.queryByRole('listbox')).toBeNull();
});

it('moves the active row with Down and Up, and Enter picks it', () => {
  const { field, onPick } = setup();

  type(field, 'Riet');
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  expect(field.getAttribute('aria-activedescendant')).toBe(rows()[0]!.id);
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  fireEvent.keyDown(field, { key: 'ArrowUp' });
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  expect(rows()[1]!.getAttribute('aria-selected')).toBe('true');
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(onPick).toHaveBeenCalledWith('place-2', 'Rietkuil');
});

it('closes the list on Esc and stops the Esc', () => {
  const { field } = setup();

  type(field, 'Riet');

  const open = fireEvent.keyDown(field, { key: 'Escape' });

  expect(open).toBe(false);
  expect(screen.queryByRole('listbox')).toBeNull();
  // A second Esc has nothing to close, so the panel gets it.
  expect(fireEvent.keyDown(field, { key: 'Escape' })).toBe(true);
});

it('closes the list on a press outside and on blur', () => {
  const { field } = setup();

  type(field, 'Riet');
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole('listbox')).toBeNull();
  type(field, 'Riet');
  fireEvent.blur(field);
  expect(screen.queryByRole('listbox')).toBeNull();
});

it('keeps the list for a press inside the field', () => {
  const { field } = setup();

  type(field, 'Riet');
  fireEvent.pointerDown(field);
  expect(screen.getByRole('listbox')).toBeInstanceOf(HTMLElement);
});

it('shows the helper, and a disabled field', () => {
  setup(PLACES, { disabled: true, helper: 'Pick a place from the list' });

  const field = screen.getByRole('combobox', { name: 'Place name' });

  expect((field as HTMLInputElement).disabled).toBe(true);
  expect(screen.getByText('Pick a place from the list')).toBeInstanceOf(
    HTMLElement
  );
});

// EXP-04, M3.3.13
it('shows the error under the field', () => {
  const { field } = setup(PLACES, { error: 'Use 200 characters or fewer.' });

  expect(field.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByText('Use 200 characters or fewer.')).toBeInstanceOf(
    HTMLElement
  );
});

it('shows the name on the Map date', () => {
  const named: NamedPlace = {
    ...place(1, 'Port Elizabeth'),
    names: [
      { name: 'Port Elizabeth', to: { date1: '2021' } },
      { from: { date1: '2021' }, name: 'Gqeberha' },
    ] as NamedPlace['names'],
  };
  const { field } = setup([named], { day: toDay('2022-06-01') });

  type(field, 'Gqe');
  expect(within(rows()[0]!).getByText('Gqeberha')).toBeInstanceOf(HTMLElement);
});

it('turns off the spell check of the name', () => {
  const { field } = setup();

  expect(field.getAttribute('spellcheck')).toBe('false');
});
