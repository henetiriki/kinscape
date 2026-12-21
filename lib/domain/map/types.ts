import type { BoundaryVersion, Day } from '@ks/lib/domain/boundaries/types';

/** Places that overlap: the keys of the Places, the Pins they hold, and the mean of the Pin points. */
export type CloseGroup = {
  count: number;
  keys: string[];
  middle: [number, number];
};

/** A Place that shows Pins: how many, and where, as longitude and latitude. */
export type ClosePoint = {
  count: number;
  key: string;
  position: [number, number];
};

/** A ring of a fan of Pins: its radius in px and the number of Pins on it. */
export type FanRing = { count: number; radius: number };

/** Where a Pin of a fan sits: its ring, counted from 0, and its offset in px from the Place, with y down. */
export type FanSpot = { ring: number; x: number; y: number };

/** A one-click way out of a problem: the day to go to, shown at `precision`. */
export type Fix = { day: Day; label: string; precision: Precision };

export type PolityCollection = {
  features: PolityFeature[];
  type: 'FeatureCollection';
};

/** A boundary or a label feature of the `polities` source, with its `kind`, `polity` and dates in `properties`. */
export type PolityFeature = {
  geometry:
    { coordinates: number[]; type: 'Point' } | BoundaryVersion['geometry'];
  properties: Record<string, boolean | null | number | string>;
  type: 'Feature';
};

export type Precision = 'day' | 'month' | 'year';

export type Problem = { fix?: Fix; message: string };
