import { describe, expect, it } from 'vitest';

import { asDay, fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  coarserPrecision,
  dayFromSlider,
  dayOf,
  finerPrecision,
  MIN_DAY,
  shownDate,
  sliderMax,
  sliderPlace,
  sliderValue,
  stepDay,
  todayDay,
  yearOf,
} from '@ks/lib/domain/map/map-date.mts';

const today = toDay('2026-10-21');

describe('dayOf', () => {
  it('counts UTC days since 1652-01-01', () => {
    expect(dayOf(new Date('2009-04-03T23:59:59Z'))).toBe(toDay('2009-04-03'));
    expect(dayOf(new Date('1652-01-01T00:00:00Z'))).toBe(0);
  });
});

describe('finerPrecision', () => {
  it('returns the finer of two precisions', () => {
    expect(finerPrecision('year', 'month')).toBe('month');
    expect(finerPrecision('day', 'month')).toBe('day');
    expect(finerPrecision('year', 'year')).toBe('year');
  });
});

describe('coarserPrecision', () => {
  it('returns the coarser of two precisions', () => {
    expect(coarserPrecision('year', 'month')).toBe('year');
    expect(coarserPrecision('day', 'month')).toBe('month');
    expect(coarserPrecision('day', 'day')).toBe('day');
  });
});

describe('yearOf', () => {
  it('gives the calendar year of a day', () => {
    expect(yearOf(MIN_DAY)).toBe(1652);
    expect(yearOf(toDay('1899-12-31'))).toBe(1899);
    expect(yearOf(toDay('1900-01-01'))).toBe(1900);
  });
});

describe('stepDay', () => {
  // MAP-03
  it('steps forward from 2020-03-15 by the precision', () => {
    const day = toDay('2020-03-15');

    expect(fromDay(stepDay(day, 'year', 1, today))).toBe('2021-03-15');
    expect(fromDay(stepDay(day, 'month', 1, today))).toBe('2020-04-15');
    expect(fromDay(stepDay(day, 'day', 1, today))).toBe('2020-03-16');
  });

  it('steps back', () => {
    const day = toDay('2020-03-15');

    expect(fromDay(stepDay(day, 'year', -1, today))).toBe('2019-03-15');
    expect(fromDay(stepDay(day, 'month', -3, today))).toBe('2019-12-15');
    expect(fromDay(stepDay(day, 'day', -15, today))).toBe('2020-02-29');
  });

  it('moves 29 February to 28 February at Year', () => {
    expect(fromDay(stepDay(toDay('2020-02-29'), 'year', 1, today))).toBe(
      '2021-02-28'
    );
  });

  it('stops at 1652-01-01 and the last date', () => {
    expect(stepDay(MIN_DAY, 'year', -1, today)).toBe(MIN_DAY);
    expect(stepDay(today, 'day', 1, today)).toBe(today);
    expect(stepDay(toDay('2026-09-30'), 'month', 1, today)).toBe(today);
  });
});

describe('slider', () => {
  it('counts steps from 1652-01-01', () => {
    expect(sliderMax('year', today)).toBe(374);
    expect(sliderMax('month', today)).toBe(374 * 12 + 9);
    expect(sliderMax('day', today)).toBe(today);
    expect(sliderValue(toDay('1800-05-06'), 'year')).toBe(148);
    expect(sliderValue(toDay('1800-05-06'), 'month')).toBe(148 * 12 + 4);
    expect(sliderValue(toDay('1800-05-06'), 'day')).toBe(toDay('1800-05-06'));
  });

  it('keeps the month and day it can', () => {
    const day = toDay('2020-03-31');

    expect(fromDay(dayFromSlider(148, day, 'year', today))).toBe('1800-03-31');
    expect(fromDay(dayFromSlider(148 * 12 + 1, day, 'month', today))).toBe(
      '1800-02-28'
    );
    expect(dayFromSlider(5, day, 'day', today)).toBe(asDay(5));
  });

  it('never passes the ends', () => {
    expect(dayFromSlider(374, today, 'year', today)).toBe(today);
    expect(dayFromSlider(-3, today, 'day', today)).toBe(MIN_DAY);
  });
});

describe('sliderPlace', () => {
  // MAP-03
  it('is the slider value at the start of a step', () => {
    const day = toDay('1800-05-01');

    expect(sliderPlace(toDay('1800-01-01'), 'year')).toBe(148);
    expect(sliderPlace(day, 'month')).toBe(148 * 12 + 4);
    expect(sliderPlace(day, 'day')).toBe(day);
  });

  // MAP-03
  it('adds the share of the year or the month that has passed', () => {
    // 1900 has 365 days; 1 July is day 181 (0-based) of the year.
    expect(sliderPlace(toDay('1900-07-01'), 'year')).toBeCloseTo(
      248 + 181 / 365,
      10
    );
    // February 1904 has 29 days; the 16th is 15 days in.
    expect(sliderPlace(toDay('1904-02-16'), 'month')).toBeCloseTo(
      (1904 - 1652) * 12 + 1 + 15 / 29,
      10
    );
  });

  // MAP-03
  it('puts the first day of the next year on the next step', () => {
    expect(sliderPlace(toDay('1901-01-01'), 'year')).toBe(249);
    expect(sliderPlace(toDay('1900-12-31'), 'year')).toBeLessThan(249);
  });
});

describe('labels', () => {
  it('shows the date at the precision', () => {
    const day = toDay('2026-10-21');

    expect(shownDate(day, 'year')).toBe('2026');
    expect(shownDate(day, 'month')).toBe('2026-10');
    expect(shownDate(day, 'day')).toBe('2026-10-21');
  });

  it('knows today', () => {
    expect(fromDay(todayDay())).toBe(new Date().toISOString().slice(0, 10));
  });
});
