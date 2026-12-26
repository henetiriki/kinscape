import type { Position } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { politiesAt } from '@ks/lib/domain/boundaries/polities-at.mts';
import {
  borderDates,
  boundaryCoverage,
  nearestBorders,
} from '@ks/lib/domain/map/coverage.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

export const DATA = loadAppData();

/** The shapes of the Cape, in date order. */
export const CAPE_SHAPES = DATA.boundaries
  .filter(({ polity }) => polity === 'cape-colony')
  .toSorted((a, b) => a.validFrom - b.validFrom);

export const CAPE_TOWN: Position = [-33.9249, 18.4241];
export const FORT_BEAUFORT: Position = [-32.7833, 26.6333];
export const PEDDIE: Position = [-33.195, 27.12];

export const at = ([latitude, longitude]: Position, date: string) =>
  politiesAt({ latitude, longitude }, toDay(date), DATA);

export const AREAS = DATA.boundaries.filter(({ level }) => level === 'area');

/** The areas that hold a place on a date, by Polity id in order. */
export const areasAt = (place: Position, date: string) =>
  at(place, date)
    .filter(({ type }) => type === 'area')
    .map(({ polity }) => polity)
    .toSorted((a, b) => a.localeCompare(b));

/** The data with no African area, for a check of the colonies at a place that an area can hold. */
export const CAPE_DATA = {
  ...DATA,
  boundaries: DATA.boundaries.filter(({ level }) => level !== 'area'),
};

export const capeAt = ([latitude, longitude]: Position, date: string) =>
  politiesAt({ latitude, longitude }, toDay(date), CAPE_DATA);

/** The year or the day that the notice of `date` names. */
export const noticeOf = (date: string): string | undefined => {
  const day = toDay(date);
  const nearest = nearestBorders(
    boundaryCoverage(DATA),
    day,
    toDay('2026-01-01')
  );

  return nearest === undefined ? undefined : borderDates(day, nearest).nearest;
};
