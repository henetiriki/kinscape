import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { PersonPanelView } from '@ks/features/map/types';
import type { PersonSummary } from '@ks/lib/domain/persons/types';
import type { UnmappedPin } from '@ks/lib/domain/pins/types';

import {
  PersonPanel,
  PersonSheet,
  PinList,
} from '@ks/features/map/components/PersonPanel';
import { JAN, JAN_PINS, MARIA, MARIA_PINS } from '@ks/lib/design/samples.mts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { EVENT_WINDOW_YEARS } from '@ks/lib/domain/pins/shown.mts';

const show = (
  props: Partial<Parameters<typeof PersonPanel>[0]> = {},
  person: PersonSummary = MARIA
) =>
  render(
    <PersonPanel
      onClose={() => {}}
      onSelect={() => {}}
      view={{
        pins: { person, pins: MARIA_PINS, unmapped: [] },
        state: 'loaded',
      }}
      years={EVENT_WINDOW_YEARS}
      {...props}
    />
  );

const VIEWS: [string, PersonPanelView][] = [
  ['loading', { state: 'loading' }],
  ['failed', { onRetry: () => {}, state: 'failed' }],
  [
    'no pins',
    { pins: { person: MARIA, pins: [], unmapped: [] }, state: 'loaded' },
  ],
  ['unknown', { state: 'unknown' }],
];

/** The width step of each `LoadingBar`, in document order. */
const widths = () =>
  screen
    .getAllByTestId('loading-bar')
    .map(bar => bar.getAttribute('data-width'));

describe('PersonPanel states', () => {
  // EXP-05
  it('loading with no name shows a bar in the header and three bars in the body', () => {
    show({ view: { state: 'loading' } });

    expect(widths()).toEqual(['m', 'l', 'l', 'l']);
    expect(
      // eslint-disable-next-line testing-library/no-node-access -- the busy part has no role to query
      screen.getAllByTestId('loading-bar')[1].parentElement
    ).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByText(/\d{4}/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Wynberg/ })).toBeNull();
  });

  // EXP-05
  it('loading with a name shows the name and no header bar', () => {
    show({ view: { name: 'Maria Rossouw', state: 'loading' } });

    screen.getByRole('heading', { level: 3, name: 'Maria Rossouw' });
    expect(widths()).toEqual(['l', 'l', 'l']);
  });

  // EXP-05
  it('failed shows the error and runs onRetry on "Try again"', () => {
    const onRetry = vi.fn();

    show({ view: { name: 'Maria Rossouw', onRetry, state: 'failed' } });
    screen.getByRole('alert');
    screen.getByText("Couldn't load the pins");
    screen.getByText("The pins didn't load.");
    screen.getByRole('heading', { level: 3, name: 'Maria Rossouw' });
    expect(screen.queryByText(/\d{4}/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  // EXP-05
  it('failed with no name shows only Close in the header', () => {
    show({ view: { onRetry: () => {}, state: 'failed' } });

    expect(screen.queryByRole('heading')).toBeNull();
    screen.getByRole('button', { name: 'Close' });
  });

  // EXP-05
  it('no pins shows the line and the life dates', () => {
    show({
      view: {
        pins: { person: MARIA, pins: [], unmapped: [] },
        state: 'loaded',
      },
    });

    expect(screen.getByText('Maria Rossouw has no pins yet.')).toBeVisible();
    expect(screen.getByText('1850 – 1921')).toBeVisible();
  });

  // EXP-05
  it('trims the name of a Person with no surname in the header and the no-pins line', () => {
    const person = { ...MARIA, surname: '' };

    show({
      view: { pins: { person, pins: [], unmapped: [] }, state: 'loaded' },
    });

    expect(screen.getByRole('heading').textContent).toBe('Maria');
    expect(screen.getByText(/has no pins yet/).textContent).toBe(
      'Maria has no pins yet.'
    );
  });

  // EXP-05
  it('unknown shows the line, no name and no body', () => {
    show({ view: { state: 'unknown' } });

    screen.getByText("This person isn't in the tree.");
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByText(/no pins yet/)).toBeNull();
  });

  // EXP-05
  it.each(VIEWS)('runs onClose on Close and on Esc when %s', (_, view) => {
    const onClose = vi.fn();

    show({ onClose, view });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.keyDown(screen.getByRole('complementary'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('PersonPanel', () => {
  // EXP-05
  it('shows the name, the life dates and a row for each Pin in the order given', () => {
    show({
      view: {
        pins: { person: MARIA, pins: MARIA_PINS.slice(0, 3), unmapped: [] },
        state: 'loaded',
      },
    });

    screen.getByRole('complementary', { name: 'Person panel' });
    screen.getByRole('heading', { level: 3, name: 'Maria Rossouw' });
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
    show({
      view: {
        pins: { person: JAN, pins: JAN_PINS, unmapped: [] },
        state: 'loaded',
      },
    });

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
});

const sheet = (
  props: Partial<Parameters<typeof PersonSheet>[0]> = {},
  view: PersonPanelView = {
    pins: { person: MARIA, pins: MARIA_PINS, unmapped: [] },
    state: 'loaded',
  }
) =>
  render(
    <PersonSheet
      onClose={() => {}}
      onSelect={() => {}}
      open
      view={view}
      years={EVENT_WINDOW_YEARS}
      {...props}
    />
  );

describe('PersonSheet', () => {
  // EXP-05, NFR-05
  it('shows the name, the life dates and the rows, with no "Edit"', () => {
    sheet();

    screen.getByRole('dialog', { name: 'Maria Rossouw' });
    screen.getByText('1850 – 1921');
    screen.getByRole('button', { name: 'Birth, about 1850' });
    expect(screen.queryByRole('button', { name: /^Edit/ })).toBeNull();
  });

  // EXP-05
  it('runs onSelect with the Pin of the clicked row', () => {
    const onSelect = vi.fn();

    sheet({ onSelect });
    fireEvent.click(screen.getByRole('button', { name: 'Birth, about 1850' }));

    expect(onSelect).toHaveBeenCalledWith(MARIA_PINS[0]);
  });

  // EXP-05
  it('titles a view with no name "Person"', () => {
    sheet({}, { state: 'loading' });

    screen.getByRole('heading', { name: 'Person' });
    expect(widths()).toEqual(['l', 'l', 'l']);
  });

  // EXP-05
  it('titles a loading view with its name', () => {
    sheet({}, { name: 'Maria Rossouw', state: 'loading' });

    expect(
      screen.getByRole('heading', { name: 'Maria Rossouw' })
    ).toBeVisible();
  });

  // EXP-05
  it('says that an unknown Person is not in the tree', () => {
    sheet({}, { state: 'unknown' });

    expect(screen.getByRole('heading', { name: 'Person' })).toBeVisible();
    expect(screen.getByText("This person isn't in the tree.")).toBeVisible();
  });

  // EXP-05
  it('shows the error and "Try again" on a failed load', () => {
    const onRetry = vi.fn();

    sheet({}, { onRetry, state: 'failed' });
    screen.getByText("Couldn't load the pins");
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  // EXP-05
  it('says that a Person has no pins', () => {
    sheet(
      {},
      { pins: { person: MARIA, pins: [], unmapped: [] }, state: 'loaded' }
    );

    expect(screen.getByText('Maria Rossouw has no pins yet.')).toBeVisible();
    expect(screen.getByText('1850 – 1921')).toBeVisible();
  });

  // EXP-05
  it('runs onClose on Close', () => {
    const onClose = vi.fn();

    sheet({ onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // EXP-05
  it('is closed with `open` false', () => {
    sheet({ open: false });

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('PinList', () => {
  // EXP-05
  it('draws the rows alone, with the reasons of the map', () => {
    render(
      <PinList
        onSelect={() => {}}
        pins={JAN_PINS}
        unmapped={[]}
        years={EVENT_WINDOW_YEARS}
      />
    );

    screen.getByText('Not on the map: it starts in 1652.');
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  // PIN-10
  it('gives the giver of an inferred Place to its row', () => {
    const [birth] = MARIA_PINS;
    const baptism = {
      ...birth,
      chain: [],
      eventType: 'baptism' as const,
      id: 'baptism' as typeof birth.id,
      inferredFrom: birth.id,
    };

    render(
      <PinList
        onSelect={() => {}}
        pins={[birth, baptism]}
        unmapped={[]}
        years={EVENT_WINDOW_YEARS}
      />
    );

    expect(
      screen.getByText('Place inferred from Birth, about 1850')
    ).toBeVisible();
  });
});

const UNMAPPED: UnmappedPin[] = [
  {
    date1: '1790',
    eventType: 'baptism',
    id: 'u1' as UnmappedPin['id'],
    personId: MARIA_PINS[0].personId,
    qualifier: 'EXACT',
    span: { validFrom: toDay('1790-01-01'), validTo: toDay('1791-01-01') },
  },
  {
    date1: '1820',
    date2: '1835',
    eventType: 'residence',
    id: 'u2' as UnmappedPin['id'],
    personId: MARIA_PINS[0].personId,
    qualifier: 'FROM',
    span: { validFrom: toDay('1820-01-01'), validTo: toDay('1836-01-01') },
  },
];

describe('Unmapped pins', () => {
  const only: PersonPanelView = {
    pins: { person: MARIA, pins: [], unmapped: UNMAPPED },
    state: 'loaded',
  };

  // PIN-10, EXP-05
  it('shows a row for each Unmapped pin, in order, and not "has no pins yet"', () => {
    show({ view: only });

    expect(
      screen.getAllByText('No known place: shown off the coast')
    ).toHaveLength(2);
    expect(screen.queryByText(/has no pins yet/)).toBeNull();
  });

  // PIN-10, NFR-05
  it('shows the same rows on the sheet, with no "Edit"', () => {
    sheet({}, only);

    expect(
      screen.getAllByText('No known place: shown off the coast')
    ).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /^Edit/ })).toBeNull();
  });

  // PIN-10
  it('runs onSelect with the Unmapped pin', () => {
    const onSelect = vi.fn();

    show({ onSelect, view: only });
    fireEvent.click(screen.getByRole('button', { name: /^Baptism/ }));

    expect(onSelect).toHaveBeenCalledWith(UNMAPPED[0]);
  });
});
