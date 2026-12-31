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
