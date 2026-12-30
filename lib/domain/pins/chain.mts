import type {
  PolityLookup,
  PolityPart,
  PolityRow,
} from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { ChainRow, Pin } from '#ks/lib/domain/pins/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { politiesOver } from '#ks/lib/domain/boundaries/polities-at.mts';
import { dayText } from '#ks/lib/domain/dates/day-text.mts';
import { capitalised } from '#ks/lib/domain/text/capitalised.mts';

const NONE = 'No boundary known';

/** The first day, and the day before the part ends. */
const daysOf = ({ validFrom, validTo }: Validity): string =>
  validTo === null
    ? `From ${dayText(validFrom)}`
    : `${dayText(validFrom)} – ${dayText((validTo - 1) as Day)}`;

/**
 * The Polities over the days of a Pin (PIN-05): its span, or its date if the span is empty. The server
 * computes them on each read, so new boundary data shows with no edit of the Pin.
 */
export const chainOf = (
  pin: Pick<Pin, 'date'>,
  span: Validity,
  place: Pick<Place, 'latitude' | 'longitude'>,
  lookup: PolityLookup
): PolityPart[] =>
  politiesOver(
    place,
    span.validTo !== null && span.validTo <= span.validFrom
      ? { validFrom: pin.date.validFrom, validTo: pin.date.validTo }
      : span,
    lookup
  );

/**
 * The rows of a Click popup: the Polities that hold `point` on `day`, then their parents, then the areas
 * (#1662 plan D4). Each row has its type and no days. The list is empty if no shape holds the point.
 */
export const chainOn = (
  point: Pick<Place, 'latitude' | 'longitude'>,
  day: Day,
  lookup: PolityLookup
): ChainRow[] =>
  chainRowsOf(
    politiesOver(point, { validFrom: day, validTo: (day + 1) as Day }, lookup)
  );

/** The name of an area with its mark, such as "Gcaleka, approximate area". One home for each text that names an area. */
export const areaName = (name: string): string => `${name}, approximate area`;

/** The type text of an area row. */
export const AREA_TYPE_TEXT = 'Approximate area';

/** The data type of a district. The type check of `PolityRow` ties it to the schema. */
const DISTRICT = 'district' satisfies PolityRow['type'];

/** The type text of a district row. */
export const DISTRICT_TYPE_TEXT = capitalised(DISTRICT);

/** The mark of a district in the export, such as "Graaff-Reinet, district". */
export const DISTRICT_MARK: string = DISTRICT;

/** The mark of a row that is one claim of a contested area. One home for each text that marks a claim. */
export const CONTESTED_TEXT = 'contested claim';

/** The type text of a contested row: the type text, then " · contested claim". */
export const contestedTypeText = (typeText: string): string =>
  `${typeText} · ${CONTESTED_TEXT}`;

const isArea = ({ type }: PolityRow): boolean => type === 'area';

const isDistrict = ({ type }: PolityRow): boolean => type === DISTRICT;

/** The data type with a capital first letter, such as "Province". An area reads "Approximate area". A row with no type gives none. */
const baseTypeText = ({ type }: PolityRow): string | undefined => {
  if (type === 'area') {
    return AREA_TYPE_TEXT;
  }

  return type ? capitalised(type) : undefined;
};

/** The type text, then " · contested claim" for a contested row. A contested row with no type reads only the mark. */
const typeText = (row: PolityRow): { contested?: true; type?: string } => {
  const base = baseTypeText(row);

  if (!row.contested) {
    return base ? { type: base } : {};
  }

  return {
    contested: true,
    type: base ? contestedTypeText(base) : CONTESTED_TEXT,
  };
};

/** A row and the parts that it spans. */
type Run = { first: number; last: number; row: PolityRow };

/** One run for each row. A row joins the run of the part before it if both have the same name, type and mark. */
const runsOf = (
  parts: readonly PolityPart[],
  pick: (part: PolityPart) => PolityRow[]
): Run[] => {
  const runs: Run[] = [];

  parts.forEach((part, index) => {
    for (const row of pick(part)) {
      const run = runs.find(
        ({ last, row: other }) =>
          last === index - 1 &&
          other.name === row.name &&
          other.type === row.type &&
          other.contested === row.contested
      );

      if (run) {
        run.last = index;
      } else {
        runs.push({ first: index, last: index, row });
      }
    }
  });

  return runs;
};

/** The rows of the parts, in date order. A part with no row gives "No boundary known" if `none` is true. */
const rowsOfParts = (
  parts: readonly PolityPart[],
  pick: (part: PolityPart) => PolityRow[],
  none: boolean
): ChainRow[] => {
  const runs = runsOf(parts, pick);
  const empty = none
    ? parts.flatMap((part, index) =>
        part.rows.length === 0
          ? [{ first: index, last: index, row: { name: NONE } as PolityRow }]
          : []
      )
    : [];

  return [...runs, ...empty]
    .sort((a, b) => a.first - b.first)
    .map(({ first, last, row }) => ({
      days: daysOf({
        validFrom: parts[first].validFrom,
        validTo: parts[last].validTo,
      }),
      name: row.name,
      ...typeText(row),
    }));
};

/**
 * The rows of `ChainRows`. One part gives its rows, then its parents, then its areas, with no days. More
 * parts give the rows of each part in date order, then the parents of each part, then the areas of each
 * part (#1662 plan D4). A row joins the row of the part before it if both have the same name, type and mark,
 * and takes the days of both. A part with no row reads "No boundary known". If no part has a row, the
 * list is empty.
 */
export const chainRowsOf = (parts: readonly PolityPart[]): ChainRow[] => {
  if (parts.every(({ rows }) => rows.length === 0)) {
    return [];
  }

  if (parts.length === 1) {
    const { parents, rows } = parts[0];

    return [
      ...rows.filter(isDistrict),
      ...rows.filter(row => !isArea(row) && !isDistrict(row)),
      ...parents,
      ...rows.filter(isArea),
    ].map(row => ({ name: row.name, ...typeText(row) }));
  }

  return [
    ...rowsOfParts(parts, ({ rows }) => rows.filter(isDistrict), false),
    ...rowsOfParts(
      parts,
      ({ rows }) => rows.filter(row => !isArea(row) && !isDistrict(row)),
      true
    ),
    ...rowsOfParts(parts, ({ parents }) => parents, false),
    ...rowsOfParts(parts, ({ rows }) => rows.filter(isArea), false),
  ];
};

/** The name of a row, with the mark of an area. */
export const nameText = (row: PolityRow): string =>
  isArea(row) ? areaName(row.name) : row.name;

/** The name of the first row. If two or more rows are contested claims, the names of those rows with " / " between them. */
const claimsName = (rows: readonly PolityRow[]): string | undefined => {
  const claims = rows.filter(({ contested }) => contested);

  if (claims.length >= 2) {
    return claims.map(nameText).join(' / ');
  }

  return rows.length > 0 ? nameText(rows[0]) : undefined;
};

/**
 * The district names, then ", ", then the name of the other rows. That name is the first row. If two or
 * more rows are contested claims, it is their names with " / " between them (#1795 D2). It is `undefined`
 * for no row.
 */
export const oneLineName = (rows: readonly PolityRow[]): string | undefined =>
  [
    ...rows.filter(isDistrict).map(nameText),
    claimsName(rows.filter(row => !isDistrict(row))),
  ]
    .filter(text => text !== undefined)
    .join(', ') || undefined;

/**
 * The toast of the rows of `parts`. One part with one row names that row and its parents. One part whose
 * two rows are both contested claims names both with " / ", then its parents. Each of these two puts the
 * `lead` names first. Each other chain, such as two claims and an area, counts the different names of the
 * rows over all parts.
 */
const toastOf = (parts: readonly PolityPart[], lead: string[]): string => {
  if (
    parts.length === 1 &&
    parts[0].rows.length === 2 &&
    parts[0].rows.every(({ contested }) => contested)
  ) {
    return `Pin saved. ${[...lead, claimsName(parts[0].rows), ...parts[0].parents.map(nameText)].join(', ')}`;
  }

  if (parts.length === 1 && parts[0].rows.length === 1) {
    return `Pin saved. ${[
      ...lead,
      ...[...parts[0].rows, ...parts[0].parents].map(nameText),
    ].join(', ')}`;
  }

  const names = [...new Set(parts.flatMap(({ rows }) => rows.map(nameText)))];

  if (names.length === 0) {
    return 'Pin saved. No boundary known on its date';
  }

  return names.length === 1
    ? `Pin saved. ${names[0]}`
    : `Pin saved. ${names.length} polities`;
};

/**
 * The toast after a save. It removes the district rows from each part and runs the rule of `toastOf`
 * (#1795 D3). If that rule names the rows of one part, the district name comes first (#1804 plan D6). If
 * no part has another row, the rule runs on the district rows.
 */
export const savedText = (parts: readonly PolityPart[]): string => {
  const others = parts.map(part => ({
    ...part,
    rows: part.rows.filter(row => !isDistrict(row)),
  }));

  if (others.every(({ rows }) => rows.length === 0)) {
    return toastOf(parts, []);
  }

  return toastOf(
    others,
    parts.length === 1 ? parts[0].rows.filter(isDistrict).map(nameText) : []
  );
};
