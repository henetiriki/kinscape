import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { OceanRow } from '@ks/features/map/components/OceanList';

import {
  CLOSE_SELECTOR,
  giveSelector,
  OceanList,
} from '@ks/features/map/components/OceanList';

const row = (id: string, extra: Partial<OceanRow> = {}): OceanRow => ({
  event: 'baptism',
  id,
  name: 'Hester Botha',
  onGive: () => {},
  onName: () => {},
  reading: 'In 1896',
  recorded: '1896',
  ...extra,
});

// PIN-10
it('draws the heading, Close and a row with its name, lines and "Give a place"', () => {
  const onClose = vi.fn();
  const onGive = vi.fn();
  const onName = vi.fn();

  render(
    <OceanList onClose={onClose} rows={[row('p1', { onGive, onName })]} />
  );

  const dialog = screen.getByRole('dialog', {
    name: 'Pins with no known place',
  });

  expect(
    within(dialog).getByRole('heading', { name: 'Pins with no known place' })
  ).toBeTruthy();
  expect(within(dialog).getAllByRole('listitem')).toHaveLength(1);
  expect(within(dialog).getByText('In 1896')).toBeTruthy();
  expect(within(dialog).getByText('1896')).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Hester Botha' }));
  expect(onName).toHaveBeenCalledOnce();
  fireEvent.click(
    within(dialog).getByRole('button', {
      name: 'Give a place, Baptism, in 1896',
    })
  );
  expect(onGive).toHaveBeenCalledOnce();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledOnce();
});

// PIN-10
it('closes on Esc inside the list', () => {
  const onClose = vi.fn();

  render(<OceanList onClose={onClose} rows={[row('p1')]} />);
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(onClose).toHaveBeenCalledOnce();
});

// PIN-10
it('draws a loading bar in place of a name that loads, and no name after a failed load', () => {
  const { container } = render(
    <OceanList
      rows={[
        row('p1', { loading: true, name: undefined }),
        row('p2', { name: undefined }),
      ]}
    />
  );

  expect(container.querySelectorAll('li')).toHaveLength(2);
  expect(screen.getAllByRole('button', { name: /Give a place/ })).toHaveLength(
    2
  );
  expect(screen.queryByRole('button', { name: 'Hester Botha' })).toBeNull();
});

// PIN-10
it('draws a name with no press handler as text', () => {
  render(<OceanList rows={[row('p1', { onName: undefined })]} />);
  expect(screen.queryByRole('button', { name: 'Hester Botha' })).toBeNull();
  expect(screen.getByText('Hester Botha')).toBeTruthy();
});

// PIN-02
it('draws the names and "Give a place" as plain text while a form is open', () => {
  render(<OceanList locked rows={[row('p1')]} />);
  expect(screen.queryByRole('button', { name: 'Hester Botha' })).toBeNull();
  expect(screen.queryByRole('button', { name: /Give a place/ })).toBeNull();
  expect(screen.getByText('Hester Botha')).toBeTruthy();
  expect(screen.getByText('Give a place')).toBeTruthy();
});

// NFR-05
it('fills the sheet on a phone with no "Give a place", and ends with the note', () => {
  render(<OceanList form='inline' rows={[row('p1', { onGive: undefined })]} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(
    screen.getByRole('group', { name: 'Pins with no known place' })
  ).toBeTruthy();
  expect(screen.queryByText('Give a place')).toBeNull();
  expect(
    screen.getByText(
      'Look-up only on a phone. Add people and pins on a tablet or computer.'
    )
  ).toBeTruthy();
});

it('names the elements that the focus finds', () => {
  render(<OceanList rows={[row('p1')]} />);
  expect(document.querySelector(CLOSE_SELECTOR)).toBeTruthy();
  expect(document.querySelector(giveSelector('p1'))).toBeTruthy();
});
