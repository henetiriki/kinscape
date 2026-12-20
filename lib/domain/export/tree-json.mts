import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { FuzzyDate } from '#ks/lib/domain/dates/types.ts';
import type { ExportReads, PageRead } from '#ks/lib/domain/export/types.ts';

import { fromDay } from '#ks/lib/domain/boundaries/model.mts';
import { formatFuzzyDate } from '#ks/lib/domain/dates/fuzzy-date.mts';
import { eachPage } from '#ks/lib/domain/export/pages.mts';

/** A date as GEDCOM text (D7). A missing date stays missing, so `JSON.stringify` leaves the key out. */
const dateText = (date: FuzzyDate | undefined): string | undefined =>
  date && formatFuzzyDate(date);

const personRow = ({
  birth,
  death,
  deceased,
  givenNames,
  id,
  maidenName,
  notes,
  sex,
  surname,
  variants,
  version,
}: ExportRow<'persons'>) => ({
  birth: dateText(birth),
  death: dateText(death),
  deceased,
  givenNames,
  id,
  maidenName,
  notes,
  sex,
  surname,
  variants,
  version,
});

const relationshipRow = (row: ExportRow<'relationships'>) =>
  row.type === 'parent'
    ? row
    : {
        ...row,
        divorce: dateText(row.divorce),
        marriage: dateText(row.marriage),
      };

const placeNamesRow = ({
  names,
  placeId,
  version,
}: ExportRow<'placeNames'>) => ({
  names: names.map(({ from, name, to }) => ({
    from: dateText(from),
    name,
    to: dateText(to),
  })),
  placeId,
  version,
});

const pinRow = ({
  address,
  date,
  eventType,
  id,
  notes,
  personId,
  placeId,
  sources,
  version,
}: ExportRow<'pins'>) => ({
  address,
  date: formatFuzzyDate(date),
  eventType,
  id,
  notes,
  personId,
  placeId,
  sources,
  version,
});

type ExportRow<Key extends keyof ExportReads> = Awaited<
  ReturnType<ExportReads[Key]>
>[number];

/** Writes `"key":[…]` with one chunk for each page. */
const writeArray = async <Row, Id>(
  write: (chunk: string) => void,
  key: string,
  read: PageRead<Row, Id>,
  idOf: (row: Row) => Id,
  map: (row: Row) => unknown
): Promise<void> => {
  let first = true;

  write(`"${key}":[`);
  await eachPage(read, idOf, rows => {
    write(
      (first ? '' : ',') + rows.map(row => JSON.stringify(map(row))).join(',')
    );
    first = false;
  });
  write(']');
};

/**
 * Writes `tree.json` as text chunks, one for each page (NFR-04). The file starts with the format and the
 * export day (D4). Each row has each saved field and its `version`. A Person has no `living`, which the
 * server derives, and a Pin has no `span`.
 */
export const treeJson = async (
  reads: ExportReads,
  day: Day,
  write: (chunk: string) => void
): Promise<void> => {
  write(`{"format":1,"exported":"${fromDay(day)}",`);
  await writeArray(write, 'persons', reads.persons, row => row.id, personRow);
  write(',');
  await writeArray(
    write,
    'relationships',
    reads.relationships,
    row => row.id,
    relationshipRow
  );
  write(',');
  await writeArray(
    write,
    'places',
    reads.places,
    row => row.id,
    row => ({
      id: row.id,
      latitude: row.latitude,
      longitude: row.longitude,
      precision: row.precision,
      version: row.version,
    })
  );
  write(',');
  await writeArray(
    write,
    'placeNames',
    reads.placeNames,
    row => row.placeId,
    placeNamesRow
  );
  write(',');
  await writeArray(write, 'pins', reads.pins, row => row.id, pinRow);
  write('}');
};
