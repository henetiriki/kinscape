import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { OceanRow } from '@ks/features/map/types';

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

  within(dialog).getByRole('heading', { name: 'Pins with no known place' });
  expect(within(dialog).getAllByRole('listitem')).toHaveLength(1);
  within(dialog).getByText('In 1896');
  within(dialog).getByText('1896');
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
it('closes on Esc inside the sheet of a phone, and on no other key', () => {
  const onClose = vi.fn();

  render(<OceanList form='inline' onClose={onClose} rows={[row('p1')]} />);
  const close = screen.getByRole('button', { name: 'Close' });

  fireEvent.keyDown(close, { key: 'Enter' });
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.keyDown(close, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledOnce();
});

it('draws a row with a loading bar, or with no name, and "Give a place" in both', () => {
  render(
    <OceanList
      rows={[
        row('p1', { loading: true, name: undefined }),
        row('p2', { name: undefined }),
      ]}
    />
  );

  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getAllByRole('button', { name: /Give a place/ })).toHaveLength(
    2
  );
  expect(screen.queryByRole('button', { name: 'Hester Botha' })).toBeNull();
});

// PIN-10
it('draws a name with no press handler as text', () => {
  render(<OceanList rows={[row('p1', { onName: undefined })]} />);
  expect(screen.queryByRole('button', { name: 'Hester Botha' })).toBeNull();
  screen.getByText('Hester Botha');
});

// PIN-02
it('draws the names and "Give a place" as plain text while a form is open', () => {
  render(<OceanList locked rows={[row('p1')]} />);
  expect(screen.queryByRole('button', { name: 'Hester Botha' })).toBeNull();
  expect(screen.queryByRole('button', { name: /Give a place/ })).toBeNull();
  screen.getByText('Hester Botha');
  screen.getByText('Give a place');
});

// NFR-05
it('fills the sheet on a phone with no "Give a place", and ends with the note', () => {
  render(<OceanList form='inline' rows={[row('p1', { onGive: undefined })]} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  screen.getByRole('group', { name: 'Pins with no known place' });
  expect(screen.queryByText('Give a place')).toBeNull();
  screen.getByText(
    'Look-up only on a phone. Add people and pins on a tablet or computer.'
  );
});

it('names the elements that the focus finds', () => {
  render(<OceanList rows={[row('p1')]} />);
  /* eslint-disable testing-library/no-node-access -- the test checks the selectors that the focus uses */
  expect(document.querySelector(CLOSE_SELECTOR)).toBe(
    screen.getByRole('button', { name: 'Close' })
  );
  expect(document.querySelector(giveSelector('p1'))).toBe(
    screen.getByRole('button', { name: /Give a place/ })
  );
  /* eslint-enable testing-library/no-node-access */
});
