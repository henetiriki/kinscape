import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';
import type { NameRow } from '@ks/lib/domain/places/types.ts';

/** The Place whose names the dialog edits, and the Pin whose popup opens again when it closes. */
export type NamesTarget = {
  pinId: MapPin['id'];
  placeId: PlaceId;
  rows: NameRow[];
  /** The Place `version` that the client read with `rows`. */
  version: number;
};

/**
 * The message of a Place pick (D8, D16). `place-jump` offers the year of the nearest kept Pin.
 * `place-filters` says that the filters hide each Pin the map can show. `place-none` says that the
 * map can show no Pin.
 */
export type PlaceMessage =
  | {
      /** Sets the Map date to the day of the nearest kept Pin. */
      jump: () => void;
      kind: 'place-jump';
      name: string;
      pinYear: number;
      year: number;
    }
  | { kind: 'place-filters' | 'place-none'; name: string };
