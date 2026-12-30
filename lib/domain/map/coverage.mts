import type {
  BoundaryData,
  BoundaryVersion,
  Day,
} from '#ks/lib/domain/boundaries/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { dayText } from '#ks/lib/domain/dates/day-text.mts';
import { yearOf } from '#ks/lib/domain/map/map-date.mts';
import { nearestShownDay } from '#ks/lib/domain/pins/shown.mts';
import { merge } from '#ks/lib/domain/validity/validity.mts';

/** The Boundary versions of the level `polity`: the map draws their borders, and they count as coverage. */
export const polityVersions = ({
  boundaries,
}: BoundaryData): BoundaryVersion[] =>
  boundaries.filter(({ level }) => level === 'polity');

/** The Boundary versions of the level `area`: the map draws their dotted lines, and they are no coverage. */
export const areaVersions = ({ boundaries }: BoundaryData): BoundaryVersion[] =>
  boundaries.filter(({ level }) => level === 'area');

/** The Boundary versions of the level `district`: the map has their own features, and they are no coverage. */
export const districtVersions = ({
  boundaries,
}: BoundaryData): BoundaryVersion[] =>
  boundaries.filter(({ level }) => level === 'district');

/** The days that have a Boundary version of the level `polity`, as sorted spans that touch or overlap merged. */
export const boundaryCoverage = (data: BoundaryData): Validity[] =>
  merge(polityVersions(data));

/**
 * `day` if the coverage holds it. Otherwise the nearest day, before or after, that it holds. A tie
 * goes to the earlier day. `undefined` if it holds no day from `MIN_DAY` to `lastDay`.
 */
export const nearestBorders = (
  coverage: Validity[],
  day: Day,
  lastDay: Day
): Day | undefined =>
  nearestShownDay(
    coverage.map(shown => ({ shown })),
    day,
    lastDay
  );

/** The two days as text: full dates if they share a year, else the years. */
export const borderDates = (
  day: Day,
  nearest: Day
): { day: string; nearest: string } =>
  yearOf(day) === yearOf(nearest)
    ? { day: dayText(day), nearest: dayText(nearest) }
    : { day: String(yearOf(day)), nearest: String(yearOf(nearest)) };
