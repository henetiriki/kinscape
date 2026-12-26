/** The rows of the Legend, in the order it draws them. */
export const LEGEND_ROWS = [
  'border',
  'approximate',
  'area',
  'contested',
  'uncertain',
  'inferred',
  'noPlace',
  'events',
] as const;

/** The rows that `Legend` draws with no `rows` prop: each row but `area`, `inferred` and `noPlace`, so a board that mounts it with no rows keeps its look. */
export const BASE_LEGEND_ROWS = LEGEND_ROWS.filter(
  row => row !== 'area' && row !== 'inferred' && row !== 'noPlace'
);

/** The rows for the marks the live map draws. BND-04 adds `contested`. */
export const DRAWN_LEGEND_ROWS = LEGEND_ROWS.filter(row => row !== 'contested');
