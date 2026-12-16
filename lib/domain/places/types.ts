import type { z } from 'zod';

import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type {
  placeInputSchema,
  placeNamesInputSchema,
} from '@ks/lib/domain/places/schemas.mts';
import type { Result } from '@ks/lib/domain/result/types.ts';

/**
 * The address lookup port (PIN-01). `find` gives the suggestions for an address, an empty list for
 * no match, or `unavailable`. It never throws, and its result holds no address.
 */
export type AddressLookup = {
  find: (address: string) => Promise<Result<Suggestion[], 'unavailable'>>;
};

/** Why a text is not a point: `dms` is degrees, minutes and seconds, which the form does not read. */
export type CoordinateError =
  'dms' | 'not-decimal' | 'out-of-range' | 'required';

/**
 * A Place that matched the search text. `name` is the name of its row. `also` is the name on the
 * Map date, when the row shows another name.
 */
export type FoundPlace = { also?: string; name: string; place: NamedPlace };

/** A Place with its names, as `/data/places` sends it. */
export type NamedPlace = { names: PlaceName[] } & Place;

/** One row of the "Place names" dialog, as the text of its three fields. */
export type NameRow = { from: string; name: string; to: string };

/** The error of each field of one row. A field with no error has no key. */
export type NameRowErrors = Partial<NameRow>;

/** A saved Place. `version` starts at 1 and rises by 1 for each update. */
export type Place = { version: number } & PlaceInput;

/** What a client saves for a Place. */
export type PlaceInput = z.output<typeof placeInputSchema>;

/** A Place and the names of it that match the search text, in the saved order. */
export type PlaceMatch = { matches: string[]; place: NamedPlace };

/** One name of a Place, with optional From and To dates. */
export type PlaceName = PlaceNamesInput['names'][number];

/**
 * The saved names of one Place, in the order of D8. `version` is the Place `version` that the store
 * read with these names, so a save that sends it conflicts if the names changed since.
 */
export type PlaceNames = { placeId: PlaceId; version: number } & Pick<
  PlaceNamesInput,
  'names'
>;

/** What a client saves for the names of a Place: the whole list. */
export type PlaceNamesInput = z.output<typeof placeNamesInputSchema>;

/** The text that a client sends for `PlaceNamesInput`: the dates are text, and the action parses them. */
export type PlaceNamesRequest = z.input<typeof placeNamesInputSchema>;

/** How exactly a Place is known. Not the `Precision` of a date. */
export type PlacePrecision = PlaceInput['precision'];

/** One address match: a point inside the map bounds, its name, and where it lies. */
export type Suggestion = {
  latitude: number;
  longitude: number;
  name: string;
  precision: PlacePrecision;
  province?: string;
  town?: string;
};
