import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { Precision } from '#ks/lib/domain/map/types.ts';

import { asDay, fromDay, toDay } from '#ks/lib/domain/boundaries/model.mts';

export const PRECISIONS: Precision[] = ['year', 'month', 'day'];

/** The finer of two precisions: day over month over year. */
export const finerPrecision = (a: Precision, b: Precision): Precision =>
  PRECISIONS[Math.max(PRECISIONS.indexOf(a), PRECISIONS.indexOf(b))];

/** The coarser of two precisions: year over month over day. */
export const coarserPrecision = (a: Precision, b: Precision): Precision =>
  PRECISIONS[Math.min(PRECISIONS.indexOf(a), PRECISIONS.indexOf(b))];

/** The first Map date: 1652-01-01. */
export const MIN_DAY: Day = asDay(0);

/** The steps that Shift adds to a date key or a slider arrow. */
export const BIG_STEP = 10;

const FIRST_YEAR = 1652;

/** Days since 1652-01-01 for the calendar day of `date`, in UTC. */
export const dayOf = (date: Date): Day =>
  toDay(date.toISOString().slice(0, 10));

/** The last Map date: today, in UTC. */
export const todayDay = (): Day => dayOf(new Date());

const clamp = (days: number, max: Day): Day =>
  asDay(Math.min(Math.max(days, MIN_DAY), max));

/** The calendar year of `day`. */
export const yearOf = (day: Day): number => Number(fromDay(day).slice(0, 4));

const pad = (n: number, width: number): string =>
  String(n).padStart(width, '0');

const parts = (day: Day): [number, number, number] => {
  const [, month, date] = fromDay(day).split('-').map(Number);

  return [yearOf(day), month, date];
};

/** The day for a year and month (which may run past 1–12), keeping `date` or the month's last day. */
const build = (year: number, month: number, date: number): Day => {
  const index = year * 12 + (month - 1);
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();

  return toDay(
    pad(y, 4) + '-' + pad(m, 2) + '-' + pad(Math.min(date, last), 2)
  );
};

/** `day` moved by `count` steps of `precision`, kept between 1652-01-01 and `max`. */
export const stepDay = (
  day: Day,
  precision: Precision,
  count: number,
  max: Day
): Day => {
  if (precision === 'day') return clamp(day + count, max);

  const [year, month, date] = parts(day);

  return clamp(
    precision === 'year'
      ? build(year + count, month, date)
      : build(year, month + count, date),
    max
  );
};

/** The slider's value for `day`, in steps of `precision` from 1652-01-01. */
export const sliderValue = (day: Day, precision: Precision): number => {
  const [year, month] = parts(day);

  if (precision === 'day') return day;

  return precision === 'year'
    ? year - FIRST_YEAR
    : (year - FIRST_YEAR) * 12 + month - 1;
};

/** The place of `day` on the slider: its value plus its share of the year or the month. */
export const sliderPlace = (day: Day, precision: Precision): number => {
  if (precision === 'day') return day;

  const [year, month] = parts(day);
  const [from, to] =
    precision === 'year'
      ? [build(year, 1, 1), build(year + 1, 1, 1)]
      : [build(year, month, 1), build(year, month + 1, 1)];

  return sliderValue(day, precision) + (day - from) / (to - from);
};

/** The slider's last value: the steps from 1652-01-01 to `max`. */
export const sliderMax = (precision: Precision, max: Day): number =>
  sliderValue(max, precision);

/** The Map date for slider `value`, keeping the month and day of `day` where the precision allows. */
export const dayFromSlider = (
  value: number,
  day: Day,
  precision: Precision,
  max: Day
): Day => {
  if (precision === 'day') return clamp(value, max);

  const [, month, date] = parts(day);

  return clamp(
    precision === 'year'
      ? build(FIRST_YEAR + value, month, date)
      : build(FIRST_YEAR, value + 1, date),
    max
  );
};

/** The full date over the slider thumb. */

/** The date in the field: `2026`, `2026-10` or `2026-10-21`. */
export const shownDate = (day: Day, precision: Precision): string =>
  fromDay(day).slice(0, { day: 10, month: 7, year: 4 }[precision]);
