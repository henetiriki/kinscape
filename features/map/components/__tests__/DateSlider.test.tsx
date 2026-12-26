import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { DateSlider } from '@ks/features/map/components/DateSlider';
import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';

const today = toDay('2026-10-21');

const setup = (
  props: Partial<Parameters<typeof DateSlider>[0]> = {},
  day = toDay('1902-01-01')
) => {
  const onChange = vi.fn();
  const { container } = render(
    <DateSlider
      day={day}
      lastDay={today}
      onChange={onChange}
      precision='year'
      {...props}
    />
  );

  return { container, onChange };
};

const f = (element: Element) =>
  Number((element as HTMLElement).style.getPropertyValue('--f'));

// MAP-08
it('draws a tick at each epoch, as the thumb would sit', () => {
  setup({ ticks: [1652, 1902] });
  const ticks = screen.getAllByTestId('slider-tick');

  expect(ticks.map(tick => tick.getAttribute('data-year'))).toEqual([
    '1652',
    '1902',
  ]);
  expect(f(ticks[0])).toBe(0);
  expect(f(ticks[1])).toBeCloseTo((1902 - 1652) / (2026 - 1652));
});

it('draws a hatched span over the contested years', () => {
  setup({ contested: [{ from: 1900, to: 1902 }] });
  const span = screen.getByTestId('contested-span');

  expect(span.getAttribute('data-to')).toBe('1902');
  expect(f(span)).toBeCloseTo((1900 - 1652) / (2026 - 1652));
  expect(Number(span.style.getPropertyValue('--g'))).toBeCloseTo(
    (1903 - 1652) / (2026 - 1652)
  );
});

it('labels 1652, every 50th year and Today, but not a year at the end', () => {
  const { container } = setup();
  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the year labels are aria-hidden spans with no role; the test checks all of them in order
  const text = [...container.querySelectorAll('span > span')].map(
    span => span.textContent
  );

  expect(text).toEqual([
    '1652',
    '1700',
    '1750',
    '1800',
    '1850',
    '1900',
    '1950',
    '2000',
    'Today',
  ]);
});

// MAP-03
it("labels only 1652 and Today with labels='ends'", () => {
  const { container } = setup({ labels: 'ends' });
  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the year labels are aria-hidden spans with no role; the test checks all of them in order
  const text = [...container.querySelectorAll('span > span')].map(
    span => span.textContent
  );

  expect(text).toEqual(['1652', 'Today']);
});

it('drops a year label that would touch Today', () => {
  const { container } = setup({ lastDay: toDay('2001-01-01') });

  expect(container.textContent).not.toContain('2000');
});

it('places the marks at month precision', () => {
  setup({ precision: 'month', ticks: [1652] });

  expect(f(screen.getByTestId('slider-tick'))).toBe(0);
});

it('moves ten steps with Shift and an arrow', () => {
  const { onChange } = setup({}, toDay('1902-05-06'));
  const slider = screen.getByRole('slider', { name: 'Map date' });

  fireEvent.keyDown(slider, { key: 'ArrowRight', shiftKey: true });
  expect(onChange).toHaveBeenLastCalledWith(toDay('1912-05-06'));
  fireEvent.keyDown(slider, { key: 'ArrowLeft', shiftKey: true });
  expect(onChange).toHaveBeenLastCalledWith(toDay('1892-05-06'));
});

// NFR-06
it('names the date keys in aria-keyshortcuts', () => {
  setup();
  expect(screen.getByRole('slider').getAttribute('aria-keyshortcuts')).toBe(
    ', . Shift+, Shift+. Shift+ArrowLeft Shift+ArrowRight'
  );
});

it('stops Shift and an arrow at both ends', () => {
  const first = setup({}, asDay(0));

  fireEvent.keyDown(screen.getByRole('slider'), {
    key: 'ArrowLeft',
    shiftKey: true,
  });
  expect(first.onChange).toHaveBeenLastCalledWith(asDay(0));
});

it('leaves a plain arrow and other keys to the range', () => {
  const { onChange } = setup();
  const slider = screen.getByRole('slider');

  fireEvent.keyDown(slider, { key: 'ArrowRight' });
  fireEvent.keyDown(slider, { key: 'a', shiftKey: true });
  expect(onChange).not.toHaveBeenCalled();
});

// MAP-08
it('keeps the browser from moving the thumb itself on Shift and an arrow', () => {
  setup();
  const slider = screen.getByRole('slider');

  expect(fireEvent.keyDown(slider, { key: 'ArrowRight', shiftKey: true })).toBe(
    false
  );
  expect(fireEvent.keyDown(slider, { key: 'ArrowRight' })).toBe(true);
});

// MAP-08
it('puts a mark before the first year at the start of the track', () => {
  setup({ ticks: [900] });

  expect(f(screen.getByTestId('slider-tick'))).toBe(0);
});

// MAP-08
it('keeps a year label that sits exactly at the gap from Today', () => {
  // 2450 is 42 of the 840 years between 1652 and 2492: exactly the label gap.
  render(
    <DateSlider
      day={toDay('2400-01-01')}
      lastDay={toDay('2492-01-01')}
      onChange={vi.fn()}
      precision='year'
    />
  );

  screen.getByText('2450');
  expect(screen.queryByText('2500')).toBeNull();
});

// MAP-08
it('keeps the hatched span of the same years when another span goes', () => {
  const props = {
    day: toDay('1902-01-01'),
    lastDay: today,
    onChange: vi.fn(),
    precision: 'year' as const,
  };
  const { rerender } = render(
    <DateSlider
      {...props}
      contested={[
        { from: 1700, to: 1710 },
        { from: 1800, to: 1810 },
      ]}
    />
  );
  const [, second] = screen.getAllByTestId('contested-span');

  rerender(<DateSlider {...props} contested={[{ from: 1800, to: 1810 }]} />);
  expect(screen.getByTestId('contested-span')).toBe(second);
});
