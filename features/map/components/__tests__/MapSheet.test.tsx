import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import type { panelTab } from '@ks/features/map/components/MapPanel';
import type { FilterPeople } from '@ks/features/map/types';
import type { PinFilters } from '@ks/lib/domain/pins/types.ts';

import { MapSheet } from '@ks/features/map/components/MapSheet';
import { NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';

const PEOPLE: FilterPeople = {
  branchChoices: [{ label: 'Choose a person', value: '' }],
  branchDisabled: false,
  choices: [{ label: 'Anyone', value: '' }],
  disabled: false,
  helper: 'Matches spelling variants too',
};

const Sheet = ({
  onClose = vi.fn(),
  people,
  start = 'layers',
}: {
  onClose?: () => void;
  people?: FilterPeople;
  start?: ReturnType<typeof panelTab>;
}) => {
  const [value, setValue] = useState<PinFilters>(NO_FILTERS);
  const [selected, setSelected] = useState(start);

  return (
    <MapSheet
      layers={<p>The groups</p>}
      legend={<p>The legend</p>}
      onChange={setValue}
      onClose={onClose}
      onSelect={setSelected}
      open
      people={people}
      selected={selected}
      value={value}
    />
  );
};

const sheet = () => screen.getByRole('dialog', { name: 'Layers and filters' });

// EXP-03
it('is named "Layers and filters", with the tabs and the groups and legend of Layers', () => {
  render(<Sheet />);

  expect(
    within(sheet())
      .getAllByRole('tab')
      .map(tab => tab.textContent)
  ).toEqual(['Layers', 'Filters']);
  within(sheet()).getByText('The groups');
  within(sheet()).getByText('The legend');
  expect(
    within(sheet()).queryByRole('button', { name: 'Clear filters' })
  ).toBeNull();
});

// EXP-03
it('shows the fields and "Clear filters" on Filters, and the badge on both tabs', () => {
  render(<Sheet people={PEOPLE} />);
  fireEvent.click(screen.getByRole('tab', { name: 'Filters' }));
  within(sheet()).getByLabelText('Person');
  within(sheet()).getByLabelText('Surname');
  within(sheet()).getByRole('group', { name: 'Event type' });
  within(sheet()).getByLabelText('Branch');
  fireEvent.click(screen.getByRole('button', { name: 'Birth' }));
  screen.getByRole('tab', { name: 'Filters, 1 active' });
  fireEvent.click(screen.getByRole('tab', { name: /^Layers/ }));
  screen.getByRole('tab', { name: 'Filters, 1 active' });
  fireEvent.click(screen.getByRole('tab', { name: /^Filters/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByRole('tab', { name: 'Filters' }).textContent).toBe(
    'Filters'
  );
});

// EXP-03
it('shows the Event type field only without people, and opens on the tab it is given', () => {
  render(<Sheet start='filters' />);
  within(sheet()).getByRole('group', { name: 'Event type' });
  expect(within(sheet()).queryByLabelText('Person')).toBeNull();
});

// EXP-03
it('links each tab to the body of the sheet', () => {
  render(<Sheet />);

  const controls = screen
    .getAllByRole('tab')
    .map(tab => tab.getAttribute('aria-controls'));

  expect(controls[0]).toBeTruthy();
  expect(controls[1]).toBe(controls[0]);
  expect(screen.getByRole('tabpanel').id).toBe(controls[0]);
});

// NFR-05
it('closes from Close', () => {
  const onClose = vi.fn();

  render(<Sheet onClose={onClose} />);
  fireEvent.click(within(sheet()).getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
