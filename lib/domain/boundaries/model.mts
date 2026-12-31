import type {
  BoundaryData,
  Day,
  Source,
} from '#ks/lib/domain/boundaries/types.ts';

const DAY_MS = 86_400_000;
const EPOCH_MS = Date.UTC(1652, 0, 1);

/** A whole number of days since 1652-01-01 as a Day. */
export const asDay = (days: number): Day => days as Day;

export const toDay = (isoDate: string): Day =>
  asDay(Math.round((Date.parse(`${isoDate}T00:00:00Z`) - EPOCH_MS) / DAY_MS));

/** The rows of `data.sources` that a Boundary version has as `source` or in `cites`, in the order of `data.sources`. */
export const citedSources = (data: BoundaryData): Source[] => {
  const cited = new Set(
    data.boundaries.flatMap(version => [version.source, ...version.cites])
  );

  return data.sources.filter(row => cited.has(row.id));
};

export const fromDay = (day: Day): string =>
  new Date(EPOCH_MS + day * DAY_MS).toISOString().slice(0, 10);

/** Whether `days` since 1652-01-01 is a date that `Date` can write, so `fromDay` does not throw. */
export const isWritableDay = (days: number): boolean =>
  Number.isFinite(new Date(EPOCH_MS + days * DAY_MS).getTime());

/** The key of the first day of a version of a Polity. `goesOn` reads it. */
export const startKey = (polity: string, day: Day): string =>
  `${polity}/${day}`;

/** The first days of the versions, as keys: one for each Polity and day. */
export const startsOf = (
  versions: readonly { polity: string; validFrom: Day }[]
): Set<string> =>
  new Set(versions.map(({ polity, validFrom }) => startKey(polity, validFrom)));

/** Whether a version of the Polity starts on `day`, among `starts` from `startsOf`. */
export const goesOn = (
  starts: ReadonlySet<string>,
  polity: string,
  day: Day
): boolean => starts.has(startKey(polity, day));
