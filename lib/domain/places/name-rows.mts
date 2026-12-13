import type { FuzzyDateError } from '#ks/lib/domain/dates/types.ts';
import type { FormIssue } from '#ks/lib/domain/forms/types.ts';
import type { PlaceId } from '#ks/lib/domain/ids/types.ts';
import type {
  NameRow,
  NameRowErrors,
  PlaceName,
  PlaceNamesRequest,
} from '#ks/lib/domain/places/types.ts';
import type { Result } from '#ks/lib/domain/result/types.ts';

import { fuzzyDateMessage } from '#ks/lib/domain/dates/fuzzy-date-text.mts';
import { formatFuzzyDate } from '#ks/lib/domain/dates/fuzzy-date.mts';
import { MAX_NAME } from '#ks/lib/domain/persons/schemas.mts';
import { placeNameSchema } from '#ks/lib/domain/places/schemas.mts';
import { err, ok } from '#ks/lib/domain/result/result.mts';

/** The row of a Place with no name, and the row that "Add a name" adds. */
export const EMPTY_ROW: NameRow = { from: '', name: '', to: '' };

/** The rows of the dialog for the saved names: the text of each name and date. */
export const rowsOf = (names: readonly PlaceName[]): NameRow[] =>
  names.map(({ from, name, to }) => ({
    from: from === undefined ? '' : formatFuzzyDate(from),
    name,
    to: to === undefined ? '' : formatFuzzyDate(to),
  }));

/** The text of a row without the blanks at its ends: the input that `placeNameSchema` reads. */
const trimmed = ({ from, name, to }: NameRow): NameRow => ({
  from: from.trim(),
  name: name.trim(),
  to: to.trim(),
});

/** The message of an issue of `placeNameSchema` on `field`. `text` is the trimmed text of that field. */
const messageOf = (
  field: keyof NameRow,
  { code, message }: FormIssue,
  text: string
): string => {
  if (field === 'name') {
    if (code === 'too_big') return `Use ${MAX_NAME} characters or fewer.`;

    return message === 'required'
      ? 'Enter a name.'
      : 'Use a name with no hidden character.';
  }

  return message === 'to-before-from'
    ? 'Enter a To date after the From date.'
    : fuzzyDateMessage(message as FuzzyDateError, text);
};

/** The errors of one row: the message of each field that `placeNameSchema` refuses. */
const errorsOf = (row: NameRow): NameRowErrors => {
  const text = trimmed(row);
  const parsed = placeNameSchema.safeParse(text);
  const errors: NameRowErrors = {};

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      // `placeNameSchema` has the keys `from`, `name` and `to`, and the text has no other key.
      const field = issue.path[0] as keyof NameRow;

      errors[field] = messageOf(field, issue, text[field]);
    }
  }

  return errors;
};

/**
 * Checks the rows of the dialog (EXP-04). It gives the request to save, or the errors of each row, in
 * row order, with `{}` for a row that has none. The request holds the trimmed text of each row, the
 * shape that `placeNamesInputSchema` reads, so the action parses the dates itself.
 */
export const checkRows = (
  rows: readonly NameRow[],
  placeId: PlaceId
): Result<PlaceNamesRequest, NameRowErrors[]> => {
  const errors = rows.map(errorsOf);

  if (errors.some(error => Object.keys(error).length > 0)) return err(errors);

  return ok({ names: rows.map(trimmed), placeId });
};
