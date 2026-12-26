'use client';

import type { CSSProperties } from 'react';

import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { Precision } from '@ks/lib/domain/map/types';
import type { ContestedYears } from '@ks/lib/ui/types';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  BIG_STEP,
  dayFromSlider,
  sliderMax,
  sliderValue,
  yearOf,
} from '@ks/lib/domain/map/map-date.mts';
import { hatchStyle } from '@ks/lib/ui/hatch';

import styles from '@ks/features/map/components/DateSlider.module.css';

const FIRST_YEAR = 1652;
const LABEL_EVERY = 50;
/** A year label closer than this to the end gives way to "Today". */
const LABEL_GAP = 0.05;

/** Where a mark sits along the slider, 0 to 1, as the thumb would. */
const at = (year: number, precision: Precision, lastDay: Day): number => {
  const max = sliderMax(precision, lastDay);

  return (
    Math.min(
      Math.max(
        sliderValue(toDay(`${String(year).padStart(4, '0')}-01-01`), precision),
        0
      ),
      max
    ) / max
  );
};

const mark = (f: number) => ({ '--f': f }) as CSSProperties;

type MarkArgs = { lastDay: Day; precision: Precision };

const Hatches = ({
  contested,
  lastDay,
  precision,
}: { contested: ContestedYears[] } & MarkArgs) =>
  contested.map(({ from, to }) => (
    <span
      className={styles.contested}
      data-from={from}
      data-testid='contested-span'
      data-to={to}
      key={`${from}-${to}`}
      style={
        {
          '--f': at(from, precision, lastDay),
          '--g': at(to + 1, precision, lastDay),
        } as CSSProperties
      }
    />
  ));

const Ticks = ({ lastDay, precision, ticks }: { ticks: number[] } & MarkArgs) =>
  ticks.map(year => (
    <span
      className={styles.tick}
      data-testid='slider-tick'
      data-year={year}
      key={year}
      style={mark(at(year, precision, lastDay))}
    />
  ));

type Labels = 'all' | 'ends';

const Years = ({
  labels,
  lastDay,
  precision,
}: { labels: Labels } & MarkArgs) => {
  const lastYear = yearOf(lastDay);
  const years: number[] = [];

  for (
    let year = Math.floor(FIRST_YEAR / LABEL_EVERY + 1) * LABEL_EVERY;
    labels === 'all' && year <= lastYear;
    year += LABEL_EVERY
  )
    if ((lastYear - year) / (lastYear - FIRST_YEAR) >= LABEL_GAP)
      years.push(year);

  return (
    <span className={styles.years}>
      <span className={styles.first}>{FIRST_YEAR}</span>
      {years.map(year => (
        <span key={year} style={mark(at(year, precision, lastDay))}>
          {year}
        </span>
      ))}
      <span className={styles.last}>Today</span>
    </span>
  );
};

/**
 * The 1652-to-today slider. The thumb moves in steps of `precision`; Shift and an arrow move ten.
 * `ticks` are epoch years, `contested` year spans drawn hatched. The labels are 1652, every 50th year and Today.
 * With `labels='ends'` they are only 1652 and Today: the phone sheet is too narrow for the rest.
 * The marks are decorative: the field and Jump to carry the same dates.
 */
export const DateSlider = ({
  contested = [],
  day,
  labels = 'all',
  lastDay,
  onChange,
  precision,
  ticks = [],
}: {
  contested?: ContestedYears[];
  day: Day;
  labels?: Labels;
  lastDay: Day;
  onChange: (day: Day) => void;
  precision: Precision;
  ticks?: number[];
}) => {
  const max = sliderMax(precision, lastDay);
  const value = sliderValue(day, precision);

  const move = (to: number) =>
    onChange(dayFromSlider(to, day, precision, lastDay));

  return (
    <div className={styles.slider} style={hatchStyle}>
      <div aria-hidden='true' className={styles.marks}>
        <span className={styles.track} />
        <Hatches
          contested={contested}
          lastDay={lastDay}
          precision={precision}
        />
        <Ticks lastDay={lastDay} precision={precision} ticks={ticks} />
        <Years labels={labels} lastDay={lastDay} precision={precision} />
      </div>
      <input
        aria-keyshortcuts=', . Shift+, Shift+. Shift+ArrowLeft Shift+ArrowRight'
        aria-label='Map date'
        max={max}
        min={0}
        onChange={event => move(Number(event.target.value))}
        onKeyDown={event => {
          const sign = { ArrowLeft: -1, ArrowRight: 1 }[event.key];

          if (!event.shiftKey || !sign) return;

          event.preventDefault();
          move(Math.min(Math.max(value + sign * BIG_STEP, 0), max));
        }}
        step={1}
        type='range'
        value={value}
      />
    </div>
  );
};
