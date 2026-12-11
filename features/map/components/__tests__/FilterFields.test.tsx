import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { ChipOption } from '@ks/app/components/actions/types';

import {
  ClearFilters,
  FilterFields,
} from '@ks/features/map/components/FilterFields';

const CHOICES = [
  { label: 'Anyone', value: '' },
  { label: 'J. Rossouw', value: 'p1' },
];

const BIRTH: ChipOption[] = [
  { glyph: 'birth', label: 'Birth', value: 'birth' },
];

const handlers = () => ({
  onBranchChange: vi.fn(),
  onEventToggle: vi.fn(),
  onPersonChange: vi.fn(),
  onSurnamesChange: vi.fn(),
});

const show = (props = {}) => {
  const on = handlers();

  render(
    <FilterFields
      branch=''
      branches={CHOICES}
      events={[]}
      eventTypes={BIRTH}
      people={CHOICES}
      person=''
      surnames={['Rossouw']}
      {...on}
      {...props}
    />
  );

  return on;
};

// EXP-03
it('draws Person, Surname, Event type and Branch in that order', () => {
  show();

  expect(
    // eslint-disable-next-line testing-library/no-node-access -- the test checks the order of the labels and legends, and no query returns them
    [...document.querySelectorAll('label[for], legend')].map(
      node => node.textContent
    )
  ).toEqual(['Person', 'Surname', 'Event type', 'Branch']);
});

it('reports each change and shows only the values it is given', () => {
  const on = show({ person: 'p1' });

  expect((screen.getByLabelText('Person') as HTMLSelectElement).value).toBe(
    'p1'
  );
  fireEvent.change(screen.getByLabelText('Person'), { target: { value: '' } });
  fireEvent.change(screen.getByLabelText('Branch'), {
    target: { value: 'p1' },
  });
  fireEvent.click(screen.getByRole('button', { name: /Birth/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove Rossouw' }));

  expect(on.onPersonChange).toHaveBeenCalledWith('');
  expect(on.onBranchChange).toHaveBeenCalledWith('p1');
  expect(on.onEventToggle).toHaveBeenCalledWith('birth');
  expect(on.onSurnamesChange).toHaveBeenCalledWith([]);
  // Controlled: the chip stays until the caller changes `surnames`.
  screen.getByRole('button', { name: 'Remove Rossouw' });
});

it('shows the Surname helper only when it is given', () => {
  const { unmount } = render(
    <FilterFields
      branch=''
      branches={CHOICES}
      events={[]}
      eventTypes={[]}
      people={CHOICES}
      person=''
      surnameHelper='Spelling variants too'
      surnames={[]}
      {...handlers()}
    />
  );

  expect(
    screen.getByLabelText('Surname').getAttribute('aria-describedby')
  ).toBe(screen.getByText('Spelling variants too').id);
  unmount();
  show();
  expect(screen.queryByText('Spelling variants too')).toBeNull();
});

// EXP-03
it('disables Person and Surname on request, and keeps the other fields on', () => {
  show({ personDisabled: true, surnamesDisabled: true });

  expect((screen.getByLabelText('Person') as HTMLSelectElement).disabled).toBe(
    true
  );
  expect((screen.getByLabelText('Surname') as HTMLInputElement).disabled).toBe(
    true
  );
  expect((screen.getByLabelText('Branch') as HTMLSelectElement).disabled).toBe(
    false
  );
});

it('enables Person and Surname by default', () => {
  show();

  expect((screen.getByLabelText('Person') as HTMLSelectElement).disabled).toBe(
    false
  );
  expect((screen.getByLabelText('Surname') as HTMLInputElement).disabled).toBe(
    false
  );
});

// EXP-03
it('draws only the fields that it is given', () => {
  const onEventToggle = vi.fn();

  render(
    <FilterFields
      events={['birth']}
      eventTypes={BIRTH}
      onEventToggle={onEventToggle}
    />
  );

  screen.getByRole('group', { name: 'Event type' });
  expect(screen.queryByLabelText('Person')).toBeNull();
  expect(screen.queryByLabelText('Surname')).toBeNull();
  expect(screen.queryByLabelText('Branch')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Birth/ }));
  expect(onEventToggle).toHaveBeenCalledWith('birth');
});

const BRANCH_PEOPLE = [
  { label: 'Choose a person', value: '' },
  { label: 'J. Rossouw', value: 'p1' },
];

const branchPerson = {
  branchPeople: BRANCH_PEOPLE,
  branchPerson: 'p1',
  branchPersonLabel: 'Ancestors of',
};

// EXP-03
it('draws the second Person field directly after Branch, with its label', () => {
  const onBranchPersonChange = vi.fn();

  show({ ...branchPerson, onBranchPersonChange });

  expect(
    // eslint-disable-next-line testing-library/no-node-access -- the test checks the order of the labels and legends, and no query returns them
    [...document.querySelectorAll('label[for], legend')].map(
      node => node.textContent
    )
  ).toEqual(['Person', 'Surname', 'Event type', 'Branch', 'Ancestors of']);
  expect(
    (screen.getByLabelText('Ancestors of') as HTMLSelectElement).value
  ).toBe('p1');
  fireEvent.change(screen.getByLabelText('Ancestors of'), {
    target: { value: '' },
  });
  expect(onBranchPersonChange).toHaveBeenCalledWith('');
});

// EXP-03
it('draws no second Person field when the caller gives none', () => {
  show();

  expect(screen.queryByLabelText('Ancestors of')).toBeNull();
  expect(screen.getAllByRole('combobox')).toHaveLength(2);
});

// EXP-03
it('disables Branch and its second field on request, and keeps Person on', () => {
  show({
    ...branchPerson,
    branchDisabled: true,
    onBranchPersonChange: vi.fn(),
  });

  expect((screen.getByLabelText('Branch') as HTMLSelectElement).disabled).toBe(
    true
  );
  expect(
    (screen.getByLabelText('Ancestors of') as HTMLSelectElement).disabled
  ).toBe(true);
  expect((screen.getByLabelText('Person') as HTMLSelectElement).disabled).toBe(
    false
  );
});

it('has a Clear filters button that is not full width', () => {
  const onClear = vi.fn();

  render(<ClearFilters onClear={onClear} />);

  const button = screen.getByRole('button', { name: 'Clear filters' });

  fireEvent.click(button);
  expect(onClear).toHaveBeenCalledOnce();
  expect(button.hasAttribute('data-full')).toBe(false);
});
