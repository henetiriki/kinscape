import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { PersonSummary } from '@ks/lib/domain/persons/types';

import { PersonPanel, PinList } from '@ks/features/map/components/PersonPanel';
import { JAN, LISTED_PINS, MARIA } from '@ks/lib/design/samples.mts';
import { EVENT_WINDOW_YEARS } from '@ks/lib/domain/pins/shown.mts';

// The five Pins of Maria, then the one of Jan, as the boards draw them.
const MARIA_PINS = LISTED_PINS.slice(0, 5);
const JAN_PINS = LISTED_PINS.slice(5);

const show = (
  props: Partial<Parameters<typeof PersonPanel>[0]> = {},
  person: PersonSummary = MARIA
) =>
  render(
    <PersonPanel
      onClose={() => {}}
      onSelect={() => {}}
      pins={{ person, pins: MARIA_PINS }}
      years={EVENT_WINDOW_YEARS}
      {...props}
    />
  );

describe('PersonPanel', () => {
  // EXP-05
  it('shows the name, the life dates and a row for each Pin in the order given', () => {
    show({
      pins: { person: MARIA, pins: MARIA_PINS.slice(0, 3) },
    });

    expect(
      screen.getByRole('complementary', { name: 'Person panel' })
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Maria Rossouw' })
    ).toBeTruthy();
    screen.getByText('1850 – 1921');
    expect(
      screen
        .getAllByRole('button', { name: /^(?!Close)/ })
        .map(
          button => /Wynberg|Kimberley|Rietfontein/.exec(button.textContent)![0]
        )
    ).toEqual(['Wynberg', 'Kimberley', 'Rietfontein']);
  });

  // EXP-05
  it.each([
    [{ born: '', deceased: true, died: '1932' }, '? – 1932'],
    [{ born: '1889', deceased: false, died: '' }, '1889 –'],
    [{ born: '1889', deceased: true, died: '' }, '1889 – ?'],
  ])('writes the life dates of %j as "%s"', (dates, line) => {
    show({}, { ...MARIA, ...dates });

    screen.getByText(line);
  });

  // EXP-05
  it('gives the 1895 and 1930 rows of Maria their reasons', () => {
    show();

    screen.getByText('Not on the map: this place is outside it.');
    screen.getByText("Not on the map: its date is outside the person's life.");
    expect(screen.getAllByText(/^Not on the map/)).toHaveLength(2);
  });

  // EXP-05
  it('gives the 1640 row of Jan its reason', () => {
    show({ pins: { person: JAN, pins: JAN_PINS } }, JAN);

    screen.getByText('Not on the map: it starts in 1652.');
    expect(screen.queryByRole('button', { name: /Baptism/ })).toBeNull();
  });

  // EXP-05
  it('has no button on a row with a reason', () => {
    show();

    // Five rows, two of them with a reason: three row buttons, and Close.
    expect(screen.getAllByRole('button')).toHaveLength(4);
    expect(
      screen.queryByRole('button', { name: /Residence, in 1895/ })
    ).toBeNull();
  });

  // EXP-05
  it('runs onSelect with the Pin of the clicked row', () => {
    const onSelect = vi.fn();

    show({ onSelect });
    fireEvent.click(screen.getByRole('button', { name: 'Birth, about 1850' }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(MARIA_PINS[0]);
  });

  // EXP-05
  it('gives each row "Edit" with onEdit, and none without it', () => {
    const onEdit = vi.fn();
    const { unmount } = show({ onEdit });

    expect(screen.getAllByRole('button', { name: /^Edit/ })).toHaveLength(5);
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit, Birth, about 1850' })
    );
    expect(onEdit).toHaveBeenCalledWith(MARIA_PINS[0]);
    unmount();

    show();
    expect(screen.queryByRole('button', { name: /^Edit/ })).toBeNull();
  });

  // EXP-05
  it('runs onClose on Close', () => {
    const onClose = vi.fn();

    show({ onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // EXP-05
  it('runs onClose and prevents the default on an Esc inside the panel', () => {
    const onClose = vi.fn();

    show({ onClose });
    const row = screen.getByRole('button', { name: 'Birth, about 1850' });

    expect(fireEvent.keyDown(row, { key: 'Escape' })).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // EXP-05
  it('does nothing on an Esc outside the panel, or on another key', () => {
    const onClose = vi.fn();

    show({ onClose });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    fireEvent.keyDown(screen.getByRole('complementary'), { key: 'Enter' });

    expect(onClose).not.toHaveBeenCalled();
  });

  // EXP-05
  it('makes the body focusable, so a keyboard user can scroll it', () => {
    show();

    expect(
      screen
        .getByRole('button', { name: 'Birth, about 1850' })
        .closest('[tabindex="0"]')
    ).not.toBeNull();
  });
});

describe('PinList', () => {
  // EXP-05
  it('draws the rows alone, with the reasons of the map', () => {
    render(
      <PinList onSelect={() => {}} pins={JAN_PINS} years={EVENT_WINDOW_YEARS} />
    );

    screen.getByText('Not on the map: it starts in 1652.');
    expect(screen.queryByRole('complementary')).toBeNull();
  });
});
