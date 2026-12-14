import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { PolityPart } from '@ks/lib/domain/boundaries/lookup/types';
import type { ListedPin } from '@ks/lib/domain/pins/types';

import { PinRow } from '@ks/features/map/components/PinRow';
import { asDay } from '@ks/lib/domain/boundaries/model.mts';

const part = (from: number, to: null | number, name: string): PolityPart => ({
  rows: [{ name, polity: name } as PolityPart['rows'][number]],
  validFrom: asDay(from),
  validTo: to === null ? null : asDay(to),
});

const PIN: ListedPin = {
  chain: [part(0, 100000, 'Cape Colony')],
  date1: '1850',
  eventType: 'birth',
  id: 'p1',
  latitude: -33.9,
  longitude: 18.4,
  personId: 'a1',
  placeId: 'pl1',
  placeName: 'Cape Town',
  qualifier: 'ABT',
  span: { validFrom: asDay(70000), validTo: asDay(70365) },
};

describe('PinRow', () => {
  // EXP-05
  it('shows the overline, the reading, the recorded date, the Place and the chain', () => {
    render(<PinRow pin={PIN} />);

    expect(screen.getByText('Birth')).toBeTruthy();
    expect(screen.getByText('About 1850')).toBeTruthy();
    expect(screen.getByText('ABT 1850')).toBeTruthy();
    expect(screen.getByText('Cape Town')).toBeTruthy();
    expect(screen.getByText('Cape Colony')).toBeTruthy();
  });

  // PIN-05
  it('shows both polities with their days for a chain of two parts', () => {
    render(
      <PinRow
        pin={{
          ...PIN,
          chain: [part(0, 10, 'Cape Colony'), part(10, null, 'Union')],
        }}
      />
    );

    expect(screen.getByText('Cape Colony')).toBeTruthy();
    expect(screen.getByText('Union')).toBeTruthy();
    expect(screen.getByText(/^From /)).toBeTruthy();
  });

  // PIN-05
  it('reads "No boundary known on this date" for an empty chain', () => {
    render(<PinRow pin={{ ...PIN, chain: [] }} />);

    expect(screen.getByText('No boundary known on this date')).toBeTruthy();
  });

  // EXP-05
  it('has no Place line for a Place with no name', () => {
    render(<PinRow pin={{ ...PIN, placeName: undefined }} />);

    expect(screen.queryByText('Cape Town')).toBeNull();
  });

  // EXP-05
  it('names the button and "Edit" with the fan name (D3)', () => {
    render(<PinRow onEdit={() => {}} onSelect={() => {}} pin={PIN} />);

    expect(
      screen.getByRole('button', { name: 'Birth, about 1850' })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Edit, Birth, about 1850' })
    ).toBeTruthy();
  });

  // EXP-05
  it('describes the button with the Place and the chain (D5)', () => {
    render(<PinRow onSelect={() => {}} pin={PIN} />);

    expect(
      screen.getByRole('button', { description: /Cape Town.*Cape Colony/ })
    ).toBeTruthy();
  });

  // EXP-05
  it('runs onSelect with the Pin on a click of a native button', () => {
    const onSelect = vi.fn();

    render(<PinRow onSelect={onSelect} pin={PIN} />);
    const row = screen.getByRole('button');

    // A native button turns Enter and Space into this click, so the browser covers the keys.
    expect(row.tagName).toBe('BUTTON');
    fireEvent.click(row);

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(PIN);
  });

  // EXP-05
  it('runs onEdit and not onSelect on "Edit"', () => {
    const onEdit = vi.fn();
    const onSelect = vi.fn();

    render(<PinRow onEdit={onEdit} onSelect={onSelect} pin={PIN} />);
    fireEvent.click(screen.getByRole('button', { name: /^Edit/ }));

    expect(onEdit).toHaveBeenCalledWith(PIN);
    expect(onSelect).not.toHaveBeenCalled();
  });

  // EXP-05
  it('has no "Edit" with no onEdit', () => {
    render(<PinRow onSelect={() => {}} pin={PIN} />);

    expect(screen.queryByText('Edit')).toBeNull();
  });

  // PIN-05
  it.each([
    ['before-map', 'Not on the map: it starts in 1652.', false],
    ['outside-map', 'Not on the map: this place is outside it.', false],
    [
      'outside-life',
      "Not on the map: its date is outside the person's life.",
      true,
    ],
  ] as const)(
    'with the reason %s: the line, no button, chain %s',
    (reason, text, chain) => {
      render(
        <PinRow
          onEdit={() => {}}
          onSelect={() => {}}
          pin={PIN}
          reason={reason}
        />
      );

      expect(screen.getByText(text)).toBeTruthy();
      expect(screen.queryByText('Cape Colony') !== null).toBe(chain);
      expect(
        screen.queryByRole('button', { name: 'Birth, about 1850' })
      ).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Edit, Birth, about 1850' })
      ).toBeTruthy();
    }
  );

  // EXP-05
  it('has no button with a reason and no onEdit', () => {
    render(<PinRow pin={PIN} reason='before-map' />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
