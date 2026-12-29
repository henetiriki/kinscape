import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

import { DateDock } from '@ks/features/map/components/DateDock';
import { asDay, fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { nearestBorders } from '@ks/lib/domain/map/coverage.mts';

const today = toDay('2026-10-21');

const setup = (day: Day) => {
  const onChange = vi.fn();

  render(<DateDock day={day} lastDay={today} onChange={onChange} />);

  return onChange;
};

const lastDate = (onChange: ReturnType<typeof vi.fn>) =>
  fromDay(onChange.mock.calls.at(-1)?.[0]);

const field = () =>
  screen.getByRole('textbox', { name: 'Date shown' }) as HTMLInputElement;

// MAP-03
it('shows the date at Year precision in a DateField', () => {
  setup(today);
  expect(field().value).toBe('2026');
});

it('shows the date at Month and Day precision', () => {
  setup(today);
  fireEvent.click(screen.getByRole('radio', { name: 'Month' }));
  expect(field().value).toBe('2026-10');
  fireEvent.click(screen.getByRole('radio', { name: 'Day' }));
  expect(field().value).toBe('2026-10-21');
  expect(
    (screen.getByRole('radio', { name: 'Day' }) as HTMLInputElement).checked
  ).toBe(true);
});

it('steps forward and back by the precision', () => {
  const onChange = setup(toDay('2020-03-15'));

  fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
  expect(lastDate(onChange)).toBe('2021-03-15');
  fireEvent.click(screen.getByRole('radio', { name: 'Month' }));
  fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
  expect(lastDate(onChange)).toBe('2020-04-15');
  fireEvent.click(screen.getByRole('radio', { name: 'Day' }));
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(lastDate(onChange)).toBe('2020-03-14');
});

it('disables Forward on the last date', () => {
  setup(today);
  expect(
    (screen.getByRole('button', { name: 'Forward' }) as HTMLButtonElement)
      .disabled
  ).toBe(true);
  expect(
    (screen.getByRole('button', { name: 'Back' }) as HTMLButtonElement).disabled
  ).toBe(false);
});

it('disables Back on 1652-01-01', () => {
  setup(asDay(0));
  expect(
    (screen.getByRole('button', { name: 'Back' }) as HTMLButtonElement).disabled
  ).toBe(true);
  expect(
    (screen.getByRole('button', { name: 'Forward' }) as HTMLButtonElement)
      .disabled
  ).toBe(false);
});

it('moves the Map date from the slider', () => {
  const onChange = setup(today);

  fireEvent.change(screen.getByRole('slider', { name: 'Map date' }), {
    target: { value: '148' },
  });
  expect(lastDate(onChange)).toBe('1800-10-21');
});

it('goes to a typed date and takes its precision', () => {
  const onChange = setup(today);

  fireEvent.change(field(), { target: { value: '1901-05' } });
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(lastDate(onChange)).toBe('1901-05-01');
  expect(
    (screen.getByRole('radio', { name: 'Month' }) as HTMLInputElement).checked
  ).toBe(true);
});

it('shows a bad typed date as a message above the field', () => {
  const onChange = setup(today);

  fireEvent.change(field(), { target: { value: '1500' } });
  fireEvent.keyDown(field(), { key: 'Enter' });
  screen.getByText(/The map still shows 2026/);
  expect(onChange).not.toHaveBeenCalled();
});

it('shows the key hints at the precision', () => {
  setup(today);
  fireEvent.click(screen.getByRole('radio', { name: 'Day' }));
  expect(screen.getByText(/1 day · with/)).toBeVisible();
});

it('has no Play, Jump to or contested note unless they are passed', () => {
  setup(today);
  expect(
    screen.queryByRole('button', { name: 'Play through time' })
  ).toBeNull();
  expect(screen.queryByText('Jump to')).toBeNull();
  expect(screen.queryByText(/contested/)).toBeNull();
});

// BND-04, NFR-05
it('keeps the box of the note at no claim, and draws the span from the days', () => {
  render(
    <DateDock
      contestedCount={0}
      contestedDays={[
        { validFrom: toDay('1900-05-24'), validTo: toDay('1902-05-31') },
      ]}
      day={toDay('1899-01-01')}
      lastDay={today}
      onChange={vi.fn()}
    />
  );
  expect(screen.getByTestId('contested-note').textContent).toBe('');
  expect(screen.getAllByTestId('contested-span')).toHaveLength(1);
});

// BND-04
it('draws no note and no span when none is passed', () => {
  setup(today);
  expect(screen.queryByTestId('contested-note')).toBeNull();
  expect(screen.queryByTestId('contested-span')).toBeNull();
});

const full = (onPlay = vi.fn(), onChange = vi.fn()) => {
  render(
    <DateDock
      contestedCount={2}
      contestedDays={[
        { validFrom: toDay('1900-05-24'), validTo: toDay('1902-05-31') },
      ]}
      day={toDay('1902-03-04')}
      epochs={[{ year: 1652 }, { year: 1902 }]}
      lastDay={today}
      onChange={onChange}
      onPlay={onPlay}
    />
  );

  return { onChange, onPlay };
};

// MAP-08, MAP-09
it('reaches Play and each speed by keyboard, with a checked speed', () => {
  const { onPlay } = full();

  screen.getByText('2 contested claims on this date');

  const play = screen.getByRole('button', { name: 'Play through time' });

  play.focus();
  expect(play).toHaveFocus();
  screen.getByRole('radio', { name: '1' }).focus();
  expect(screen.getByRole('radio', { name: '1' })).toHaveFocus();
  fireEvent.click(play);
  expect(onPlay).toHaveBeenLastCalledWith(5);

  fireEvent.click(screen.getByRole('radio', { name: '10' }));
  expect(
    (screen.getByRole('radio', { name: '10' }) as HTMLInputElement).checked
  ).toBe(true);
  fireEvent.click(play);
  expect(onPlay).toHaveBeenLastCalledWith(10);
  screen.getByRole('radiogroup', { name: /Playback speed/ });
});

it('jumps to an epoch, within the last date', () => {
  const { onChange } = full();

  expect(
    screen.getByRole('button', { name: '1902' }).getAttribute('aria-current')
  ).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: '1652' }));
  expect(lastDate(onChange)).toBe('1652-01-01');
});

it('keeps a jump past today on today', () => {
  const onChange = vi.fn();

  render(
    <DateDock
      day={today}
      epochs={[{ year: 2026 }]}
      lastDay={asDay(toDay('2026-01-01') - 1)}
      onChange={onChange}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: '2026' }));
  expect(lastDate(onChange)).toBe('2025-12-31');
});

const sheet = (expanded: boolean, onPlay?: () => void) => {
  const onExpandedChange = vi.fn();

  render(
    <DateDock
      day={today}
      lastDay={today}
      onChange={vi.fn()}
      onPlay={onPlay}
      sheet={{ expanded, onExpandedChange }}
    />
  );

  return onExpandedChange;
};

it('shows the phone sheet collapsed without slider, precision, speed, Jump to or hints', () => {
  const onPlay = vi.fn();
  const onExpandedChange = sheet(false, onPlay);

  screen.getByRole('region', { name: 'Map date' });
  expect(field().value).toBe('2026');
  fireEvent.click(screen.getByRole('button', { name: 'Play through time' }));
  expect(onPlay).toHaveBeenCalledWith(5);
  // eslint-disable-next-line testing-library/no-node-access -- the stepper row is a div with no role; the test checks that Play is in it
  const row = screen.getByRole('button', { name: 'Back' }).parentElement!;

  expect(
    row.contains(screen.getByRole('button', { name: 'Play through time' }))
  ).toBe(true);
  expect(screen.queryByRole('slider')).toBeNull();
  expect(screen.queryByRole('radiogroup')).toBeNull();
  expect(screen.queryByText('Jump to')).toBeNull();
  expect(screen.queryByText(/with/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Expand the sheet' }));
  expect(onExpandedChange).toHaveBeenCalledWith(true);
});

it('draws the slider in the expanded phone sheet', () => {
  sheet(true);
  screen.getByRole('slider', { name: 'Map date' });
  expect(
    screen.queryByRole('button', { name: 'Play through time' })
  ).toBeNull();
});

// MAP-03: the phone sheet is too narrow for the 50-year labels; the desktop dock keeps them.
it('labels the slider of the expanded phone sheet 1652 and Today only', () => {
  sheet(true);
  screen.getByText('1652');
  screen.getByText('Today');
  expect(screen.queryByText('1700')).toBeNull();
  expect(screen.queryByText('2000')).toBeNull();
});

// MAP-03
it('labels the desktop slider every 50 years', () => {
  setup(today);
  expect(screen.getAllByText(/^(1700|2000)$/)).toHaveLength(2);
});

const detailsSheet = (expanded: boolean) =>
  render(
    <DateDock
      day={today}
      details={<p>Pin details</p>}
      lastDay={today}
      onChange={vi.fn()}
      sheet={{ expanded, onExpandedChange: vi.fn() }}
    />
  );

// PIN-02 (#862)
it('shows the details under the slider in an expanded phone sheet', () => {
  detailsSheet(true);

  const slider = screen.getByRole('slider', { name: 'Map date' });
  const details = screen.getByText('Pin details');

  expect(
    screen
      .getByRole('button', { name: 'Expand the sheet' })
      .getAttribute('aria-expanded')
  ).toBe('true');
  expect(
    slider.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
});

// PIN-02, NFR-05: the sheet is a fixed height. The slider keeps its size and the details scroll.
it('puts the slider and the details of the phone sheet in boxes of their own', () => {
  detailsSheet(true);

  const slider = screen.getByRole('slider', { name: 'Map date' });
  // eslint-disable-next-line testing-library/no-node-access -- the box has no role; the test checks its class
  const sliderBox = slider.closest('[class*=sheetSlider]');
  // eslint-disable-next-line testing-library/no-node-access -- the test checks that the details sit in their own box
  const detailsBox = screen.getByText('Pin details').parentElement;

  expect(sliderBox).not.toBeNull();
  expect(detailsBox?.className).toContain('sheetDetails');
});

it('keeps a collapsed phone sheet collapsed when it has details', () => {
  detailsSheet(false);

  expect(
    screen
      .getByRole('button', { name: 'Expand the sheet' })
      .getAttribute('aria-expanded')
  ).toBe('false');
  expect(screen.queryByRole('slider', { name: 'Map date' })).toBeNull();
});

it('ignores details on the desktop dock', () => {
  render(
    <DateDock
      day={today}
      details={<p>Pin details</p>}
      lastDay={today}
      onChange={vi.fn()}
    />
  );

  expect(screen.queryByText('Pin details')).toBeNull();
});

const typeDate = (text: string) => {
  fireEvent.change(field(), { target: { value: text } });
  fireEvent.keyDown(field(), { key: 'Enter' });
};

// MAP-03
it('keeps the phone sheet on Year and shows no precision note', () => {
  const onChange = vi.fn();

  render(
    <DateDock
      day={toDay('1901-01-01')}
      lastDay={today}
      onChange={onChange}
      sheet={{ expanded: false, onExpandedChange: vi.fn() }}
    />
  );
  typeDate('1901-06');
  expect(lastDate(onChange)).toBe('1901-06-01');
  expect(field().value).toBe('1901');
  expect(screen.queryByRole('status')).toBeNull();
});

const month = () => screen.getByRole('radio', { name: 'Month' });

it('keeps Month when less detail is typed, even on the date it shows', () => {
  const onChange = setup(toDay('1901-01-01'));

  fireEvent.click(month());
  typeDate('1901');
  expect(field().value).toBe('1901-01');
  expect((month() as HTMLInputElement).checked).toBe(true);
  expect(onChange).not.toHaveBeenCalled();

  typeDate('1905');
  expect(lastDate(onChange)).toBe('1905-01-01');
  expect(field().value).toBe('1905-01');
  expect(screen.queryByRole('status')).toBeNull();
});

it('goes to the first day of a typed year or month at Year precision', () => {
  const onChange = setup(today);

  typeDate('1901');
  expect(lastDate(onChange)).toBe('1901-01-01');
  typeDate('1901-06');
  expect(lastDate(onChange)).toBe('1901-06-01');
});

it('says each bad date once and leaves the Map date alone', () => {
  const onChange = setup(today);

  for (const [text, message] of [
    ['1651-12-31', 'Dates run from 1652 to today.'],
    ['abc', 'Use 1901, 1901-06 or 1901-06-14.'],
    ['14/06/1901', 'Use 1901, 1901-06 or 1901-06-14.'],
    ['2026-12', "That's after today."],
  ]) {
    typeDate(text);
    screen.getByText(message);
    expect(field().value).toBe(text);
  }

  expect(onChange).not.toHaveBeenCalled();
});

const Host = () => {
  const [day, setDay] = useState(toDay('2020-03-15'));

  return <DateDock day={day} lastDay={today} onChange={setDay} />;
};

it('clears the error on Esc and the slider', () => {
  render(<Host />);

  typeDate('abc');
  screen.getByText(/The map still shows/);
  fireEvent.keyDown(field(), { key: 'Escape' });
  expect(screen.queryByText(/The map still shows/)).toBeNull();
  expect(field().value).toBe('2020');

  typeDate('abc');
  fireEvent.change(screen.getByRole('slider', { name: 'Map date' }), {
    target: { value: '10' },
  });
  expect(screen.queryByText(/The map still shows/)).toBeNull();
});

it('clears the error when a step button moves the date', () => {
  render(<Host />);
  typeDate('abc');
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.queryByText(/The map still shows/)).toBeNull();
  expect(field().value).toBe('2019');
});

describe('the precision note', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows for 4 seconds when typing switches to a finer precision', () => {
    setup(today);
    typeDate('1901-06');

    expect(screen.getByRole('status').textContent).toBe(
      'Switched to month precision.'
    );
    act(() => vi.advanceTimersByTime(3999));
    screen.getByRole('status');
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('restarts the timer on a new switch', () => {
    setup(today);
    typeDate('1901-06');
    act(() => vi.advanceTimersByTime(3000));
    typeDate('1901-06-14');
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole('status').textContent).toBe(
      'Switched to day precision.'
    );
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('also shows after a fix to a finer precision', () => {
    setup(today);
    typeDate('2031');
    fireEvent.click(screen.getByRole('button', { name: 'Go to today' }));
    expect(screen.getByRole('status').textContent).toBe(
      'Switched to day precision.'
    );
  });
});

const from1910 = [{ validFrom: toDay('1910-05-31'), validTo: null }];
const from1652 = [{ validFrom: toDay('1652-04-06'), validTo: null }];

const Bordered = ({ coverage = from1910 }: { coverage?: Validity[] }) => {
  const [day, setDay] = useState(today);

  return (
    <>
      <p data-testid='day'>{fromDay(day)}</p>
      <DateDock
        day={day}
        lastDay={today}
        nearestBorders={to => nearestBorders(coverage, to, today)}
        onChange={setDay}
      />
    </>
  );
};

describe('the no-borders warning', () => {
  const text = 'No borders are mapped for 1750 yet.';

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  // MAP-03
  it('shows as a warning, not an error, and moves the Map date', () => {
    render(<Bordered />);
    typeDate('1750');
    expect(screen.getByTestId('day').textContent).toBe('1750-01-01');
    expect(screen.getByRole('status').textContent).toBe(text);
    expect(field().getAttribute('aria-invalid')).not.toBe('true');
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.queryByRole('status')).toBeNull();
  });

  // MAP-03
  it('has the full date if the nearest borders are in the same year', () => {
    render(<Bordered coverage={from1652} />);
    typeDate('1652');
    expect(screen.getByRole('status').textContent).toBe(
      'No borders are mapped for 1 January 1652 yet.'
    );
  });

  // MAP-03
  it('keeps the year with no borders at all', () => {
    render(<Bordered coverage={[]} />);
    typeDate('1750');
    expect(screen.getByRole('status').textContent).toBe(text);
  });

  it('replaces the precision note and shows nothing for a date with borders', () => {
    render(<Bordered />);
    typeDate('1750-06');
    expect(screen.getByRole('status').textContent).toBe(text);
    typeDate('2000-06-01');
    expect(screen.getByRole('status').textContent).toBe(
      'Switched to day precision.'
    );
  });

  it('is dropped when the Map date moves on', () => {
    render(<Bordered />);
    typeDate('1750');
    expect(screen.getByRole('status').textContent).toBe(text);
    fireEvent.change(screen.getByRole('slider', { name: 'Map date' }), {
      target: { value: '248' },
    });
    expect(screen.getByTestId('day').textContent).toBe('1900-01-01');
    expect(screen.queryByRole('status')).toBeNull();
  });
});

// MAP-03
describe('defaultText', () => {
  const day = toDay('1901-06-14');

  it('starts the dock with the text and its problem', () => {
    render(
      <DateDock
        day={day}
        defaultText='1901-02-30'
        lastDay={today}
        onChange={vi.fn()}
      />
    );
    expect(field().value).toBe('1901-02-30');
    expect(screen.getByText('February 1901 has 28 days.').tagName).toBe(
      'STRONG'
    );
    expect(field().getAttribute('aria-invalid')).toBe('true');
  });

  it('starts the phone sheet with the text and its problem', () => {
    render(
      <DateDock
        day={day}
        defaultText='1901-02-30'
        lastDay={today}
        onChange={vi.fn()}
        sheet={{ expanded: false, onExpandedChange: vi.fn() }}
      />
    );
    expect(field().value).toBe('1901-02-30');
    expect(screen.getByText('February 1901 has 28 days.').tagName).toBe(
      'STRONG'
    );
  });
});

// MAP-08, MAP-09
it('offers the speeds 1, 5 and 10, starts on 5, and plays at the one picked', () => {
  const { onPlay } = full();
  const radios = ['1', '5', '10'].map(
    name => screen.getByRole('radio', { name }) as HTMLInputElement
  );

  expect(radios.map(radio => radio.checked)).toEqual([false, true, false]);

  fireEvent.click(radios[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Play through time' }));
  expect(onPlay).toHaveBeenLastCalledWith(1);
});

describe('the tone of a note', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  // MAP-03
  it('marks the precision note as info, and the field not at all', () => {
    setup(today);
    typeDate('1901-06');

    expect(screen.getByRole('status').className).toContain('info');
    const box = screen.getByTestId('field-box');

    expect(box.getAttribute('data-mark')).toBeNull();
  });

  // MAP-03
  it('marks the no-borders note as a warning and marks the field', () => {
    render(<Bordered />);
    typeDate('1750');

    expect(screen.getByRole('status').className).toContain('warning');
    expect(screen.getByTestId('field-box').getAttribute('data-mark')).toBe(
      'warning'
    );
  });

  // MAP-03
  it('keeps the precision note when a later date needs no note', () => {
    setup(today);
    typeDate('1901-06');
    typeDate('1901-07');

    expect(screen.getByRole('status').textContent).toBe(
      'Switched to month precision.'
    );
  });
});

describe('date keys', () => {
  const press = (init: KeyboardEventInit, target: Element = document.body) =>
    fireEvent.keyDown(target, init);

  // NFR-06
  it('steps one with the period and comma keys', () => {
    const onChange = setup(toDay('1902-05-06'));

    press({ code: 'Period', key: '.' });
    expect(lastDate(onChange)).toBe('1903-05-06');
    press({ code: 'Comma', key: ',' });
    expect(lastDate(onChange)).toBe('1901-05-06');
  });

  // NFR-06
  it('steps ten with Shift, also where Shift+comma types a semicolon', () => {
    const onChange = setup(toDay('1902-05-06'));

    press({ code: 'Period', key: ':', shiftKey: true });
    expect(lastDate(onChange)).toBe('1912-05-06');
    press({ code: 'Comma', key: ';', shiftKey: true });
    expect(lastDate(onChange)).toBe('1892-05-06');
  });

  // NFR-06
  it('steps by the precision', () => {
    const onChange = setup(toDay('2020-03-15'));

    fireEvent.click(screen.getByRole('radio', { name: 'Month' }));
    press({ code: 'Period' });
    expect(lastDate(onChange)).toBe('2020-04-15');
    fireEvent.click(screen.getByRole('radio', { name: 'Day' }));
    press({ code: 'Comma' });
    expect(lastDate(onChange)).toBe('2020-03-14');
  });

  // NFR-06
  it('works from a slider, an option and a checkbox', () => {
    const onChange = setup(toDay('1902-05-06'));

    press({ code: 'Period' }, screen.getByRole('slider'));
    press({ code: 'Period' }, screen.getByRole('radio', { name: 'Year' }));
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  // NFR-06
  it('stops at 1652-01-01', () => {
    const onChange = setup(toDay('1655-05-06'));

    press({ code: 'Comma', shiftKey: true });
    expect(lastDate(onChange)).toBe('1652-01-01');
  });

  // NFR-06
  it('stops at today', () => {
    const onChange = setup(toDay('2024-05-06'));

    press({ code: 'Period', shiftKey: true });
    expect(lastDate(onChange)).toBe('2026-10-21');
  });

  // NFR-06
  it('leaves a text field, a menu, a modal and a modified key', () => {
    const onChange = setup(toDay('1902-05-06'));
    const menu = document.createElement('div');
    const dialog = document.createElement('dialog');
    const button = document.createElement('button');

    menu.setAttribute('role', 'menu');
    menu.append(button);
    press({ code: 'Period' }, field());
    press({ code: 'Period', ctrlKey: true });
    press({ code: 'KeyA' });
    document.body.append(menu);
    press({ code: 'Period' }, button);
    press({ code: 'Period' });
    menu.remove();
    dialog.setAttribute('open', '');
    document.body.append(dialog);
    press({ code: 'Period' });
    expect(onChange).not.toHaveBeenCalled();
    dialog.remove();
  });

  // NFR-06
  it('steps with a closed dialog on the page', () => {
    const onChange = setup(toDay('1902-05-06'));
    const dialog = document.createElement('dialog');

    document.body.append(dialog);
    press({ code: 'Period' });
    expect(onChange).toHaveBeenCalledTimes(1);
    dialog.remove();
  });

  // NFR-06
  it('does nothing in the phone form', () => {
    const onChange = vi.fn();

    render(
      <DateDock
        day={toDay('1902-05-06')}
        lastDay={today}
        onChange={onChange}
        sheet={{ expanded: false, onExpandedChange: vi.fn() }}
      />
    );
    press({ code: 'Period' });
    expect(onChange).not.toHaveBeenCalled();
  });
});
