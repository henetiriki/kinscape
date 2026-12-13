import type { PlaceId } from '#ks/lib/domain/ids/types.ts';
import type {
  NameRow,
  NameRowErrors,
  PlaceName,
  PlaceNamesInput,
} from '#ks/lib/domain/places/types.ts';
import type { Result } from '#ks/lib/domain/result/types.ts';

import { fuzzyDateMessage } from '#ks/lib/domain/dates/fuzzy-date-text.mts';
import {
  formatFuzzyDate,
  parseFuzzyDate,
} from '#ks/lib/domain/dates/fuzzy-date.mts';
import { MAX_NAME } from '#ks/lib/domain/persons/schemas.mts';
import { placeNamesInputSchema } from '#ks/lib/domain/places/schemas.mts';
import { err, ok } from '#ks/lib/domain/result/result.mts';

const REVERSED = 'Enter a To date after the From date.';

/** The rows of the dialog for the saved names: the text of each name and date. */
export const rowsOf = (names: readonly PlaceName[]): NameRow[] =>
  names.map(({ from, name, to }) => ({
    from: from === undefined ? '' : formatFuzzyDate(from),
    name,
    to: to === undefined ? '' : formatFuzzyDate(to),
  }));

/** The message of a date text that does not read, or undefined for a blank or a good date. */
const dateProblem = (text: string): string | undefined => {
  const trimmed = text.trim();

  if (trimmed === '') return undefined;
  const parsed = parseFuzzyDate(trimmed);

  return parsed.ok ? undefined : fuzzyDateMessage(parsed.error, trimmed);
};

/** The errors of one row. The checks match `placeNamesInputSchema` and give a message for each. */
const errorsOf = ({ from, name, to }: NameRow): NameRowErrors => {
  const text = name.trim();
  const fromMessage = dateProblem(from);
  const toMessage = dateProblem(to);
  const first = parseFuzzyDate(from.trim());
  const last = parseFuzzyDate(to.trim());
  const reversed =
    first.ok && last.ok && last.value.latestDay < first.value.earliestDay;

  return {
    ...(fromMessage && { from: fromMessage }),
    ...(text === '' && { name: 'Enter a name.' }),
    ...(text.length > MAX_NAME && {
      name: `Use ${MAX_NAME} characters or fewer.`,
    }),
    ...((toMessage || reversed) && { to: toMessage ?? REVERSED }),
  };
};

/**
 * Checks the rows of the dialog (EXP-04). It gives the input to save, or the errors of each row, in
 * row order, with `{}` for a row that has none.
 */
export const checkRows = (
  rows: readonly NameRow[],
  placeId: PlaceId
): Result<PlaceNamesInput, NameRowErrors[]> => {
  const errors = rows.map(errorsOf);

  if (errors.some(error => Object.keys(error).length > 0)) return err(errors);

  return ok(placeNamesInputSchema.parse({ names: rows, placeId }));
};
