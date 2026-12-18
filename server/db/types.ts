import type { Generated } from 'kysely';

import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type {
  AccountId,
  PersonId,
  PinId,
  PlaceId,
  RelationshipId,
  TreeId,
} from '@ks/lib/domain/ids/types.ts';
import type { Precision } from '@ks/lib/domain/map/types.ts';
import type { Sex } from '@ks/lib/domain/persons/types.ts';
import type { PinEventType } from '@ks/lib/domain/pins/types.ts';
import type { PlacePrecision } from '@ks/lib/domain/places/types.ts';
import type { ParentSubtype } from '@ks/lib/domain/relationships/types.ts';

/** Tables as Kysely sees them: camelCase, mapped to snake_case by `CamelCasePlugin`. */
export type Database = {
  account: {
    id: Generated<AccountId>;
    issuer: string;
    subject: string;
  };
  person: {
    createdAt: Generated<Date>;
    deceased: boolean;
    givenNames: string;
    id: PersonId;
    maidenName: string;
    notes: string;
    sex: Sex;
    surname: string;
    treeId: TreeId;
    updatedAt: Generated<Date>;
    variants: string[];
    version: Generated<number>;
  } & FuzzyDateColumnsOf<'birth'> &
    FuzzyDateColumnsOf<'death'>;
  pin: {
    address: string;
    createdAt: Generated<Date>;
    dateDate1: string;
    dateDate2: null | string;
    datePrecision: Precision;
    dateQualifier: Qualifier;
    dateValidFrom: number;
    dateValidTo: number;
    eventType: PinEventType;
    id: PinId;
    notes: string;
    personId: PersonId;
    placeId: null | PlaceId;
    sources: string;
    treeId: TreeId;
    updatedAt: Generated<Date>;
    version: Generated<number>;
  };
  place: {
    createdAt: Generated<Date>;
    id: PlaceId;
    latitude: number;
    longitude: number;
    precision: PlacePrecision;
    treeId: TreeId;
    updatedAt: Generated<Date>;
    version: Generated<number>;
  };
  placeName: {
    createdAt: Generated<Date>;
    id: Generated<string>;
    name: string;
    placeId: PlaceId;
    treeId: TreeId;
    updatedAt: Generated<Date>;
    version: Generated<number>;
  } & FuzzyDateColumnsOf<'from'> &
    FuzzyDateColumnsOf<'to'>;
  relationship: {
    createdAt: Generated<Date>;
    id: RelationshipId;
    personA: PersonId;
    personB: PersonId;
    subtype: null | ParentSubtype;
    treeId: TreeId;
    type: 'parent' | 'spouse';
    updatedAt: Generated<Date>;
    version: Generated<number>;
  } & FuzzyDateColumnsOf<'end'> &
    FuzzyDateColumnsOf<'start'>;
  schemaMigration: {
    appliedAt: Generated<Date>;
    checksum: string;
    name: string;
  };
  session: {
    accountId: AccountId;
    createdAt: Date;
    email: string;
    expiresAt: Date;
    tokenHash: string;
  };
  signInFailure: {
    emailKey: string;
    failedAt: Date;
  };
  tree: {
    id: Generated<TreeId>;
    name: string;
  };
  treeAccount: {
    accountId: AccountId;
    treeId: TreeId;
  };
};

/** The FuzzyDate columns under a prefix: `birth` gives `birthDate1`. */
export type FuzzyDateColumnsOf<Prefix extends string> = {
  [
    Key in keyof FuzzyDateColumns as `${Prefix}${Capitalize<Key>}`
  ]: FuzzyDateColumns[Key];
};

/** The six columns of a FuzzyDate; all null when there is no date. */
type FuzzyDateColumns = {
  date1: null | string;
  date2: null | string;
  precision: null | Precision;
  qualifier: null | Qualifier;
  validFrom: null | number;
  validTo: null | number;
};
