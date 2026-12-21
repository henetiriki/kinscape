/**
 * Reads each page of one row type in turn and gives it to `visit`. It stops at the first empty page, so it
 * is the one home of the page loop of an export.
 */
export const eachPage = async <Row, Id>(
  read: (after?: Id) => Promise<Row[]>,
  idOf: (row: Row) => Id,
  visit: (rows: Row[]) => void
): Promise<void> => {
  let rows = await read();

  while (rows.length > 0) {
    visit(rows);
    rows = await read(idOf(rows[rows.length - 1]));
  }
};
