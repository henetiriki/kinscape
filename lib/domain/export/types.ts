import type {
  PersonId,
  PinId,
  PlaceId,
  RelationshipId,
} from '@ks/lib/domain/ids/types.ts';
import type { PersonView } from '@ks/lib/domain/persons/types.ts';
import type { PinEventType, SpannedPin } from '@ks/lib/domain/pins/types.ts';
import type { Place, PlaceNames } from '@ks/lib/domain/places/types.ts';
import type { Relationship } from '@ks/lib/domain/relationships/types.ts';

/** The five reads of an export. The groups of `openTree` give them (`page`, `pageNames`). */
export type ExportReads = {
  persons: PageRead<PersonView, PersonId>;
  pins: PageRead<SpannedPin, PinId>;
  placeNames: PageRead<PlaceNames, PlaceId>;
  places: PageRead<Place, PlaceId>;
  relationships: PageRead<Relationship, RelationshipId>;
};

/** One read of a row type: a page of at most `PAGE_SIZE` rows after the id `after`. */
export type PageRead<Row, Id> = (after?: Id) => Promise<Row[]>;

/** One Feature of `pins.geojson`. A Pin with no Place has `geometry: null` and an empty polity (PIN-10). */
export type PinFeature = {
  geometry: { coordinates: [number, number]; type: 'Point' } | null;
  properties: {
    date: string;
    eventType: PinEventType;
    person: string;
    personId: PersonId;
    pinId: PinId;
    polity: string;
  };
  type: 'Feature';
};
