/** Local values: a custom property that holds one part's own size, with a reason from a short list. */

import type { LiteralProblem, LocalValue } from '#ks/lib/design/types.ts';

import { declarations, isSpacing } from '#ks/lib/design/groups.mts';

export const REASONS = ['shape', 'nudge', 'drawing', 'frame'] as const;

/** The reasons as a message lists them: `shape, nudge, drawing or frame`. */
export const listedReasons = (): string =>
  `${REASONS.slice(0, -1).join(', ')} or ${REASONS.at(-1)}`;

/** True if `reason` is on the list. */
export const isListed = (reason: string): boolean =>
  (REASONS as readonly string[]).includes(reason);

const LOCAL = /\/\*\s*local:(.*?)\*\//;
const OWN = /\/\*\s*own:/;
const PROPERTY = /^\s*(--[\w-]+)\s*:\s*([^;]*?)\s*;/;

/** Each `local:` comment on a custom property line, with any reason. */
export const localValues = (css: string): LocalValue[] =>
  css.split('\n').flatMap((row, index) => {
    const reason = LOCAL.exec(row)?.[1];
    const property = PROPERTY.exec(row);

    return reason === undefined || property === null
      ? []
      : [
          {
            line: index + 1,
            name: property[1],
            reason: reason.trim(),
            value: property[2],
          },
        ];
  });

const FIXED_LENGTH = /\d(px|rem)(?![\w%.])/;

/** A px or rem local value that only spacing properties of its file read, unless it is a `nudge`. */
const spacingProblems = (css: string): LiteralProblem[] => {
  const readers = declarations(css);

  return localValues(css).flatMap(({ line, name, reason, value }) => {
    const reading = readers.filter(({ value: read }) =>
      new RegExp(`var\\(${name}(?![\\w-])`).test(read)
    );

    return reason !== 'nudge' &&
      FIXED_LENGTH.test(value) &&
      reading.length > 0 &&
      reading.every(({ property }) => isSpacing(property))
      ? [
          {
            line,
            text: `The local value ${name} is a spacing value: use a space token`,
          },
        ]
      : [];
  });
};

/** The problems of the local values and `own:` comments of one `.module.css` file. */
export const localProblems = (css: string): LiteralProblem[] => [
  ...commentProblems(css),
  ...spacingProblems(css),
];

const commentProblems = (css: string): LiteralProblem[] =>
  css.split('\n').flatMap((row, index): LiteralProblem[] => {
    const line = index + 1;
    const reason = LOCAL.exec(row)?.[1]?.trim();

    if (OWN.test(row)) {
      return [
        {
          line,
          text: 'The own: comment is gone: use var(--token) or a local value',
        },
      ];
    }

    if (reason === undefined) return [];

    if (!PROPERTY.test(row)) {
      return [{ line, text: 'The local: comment is not on a custom property' }];
    }

    if (reason === '')
      return [{ line, text: 'The local: comment has no reason' }];

    return isListed(reason)
      ? []
      : [
          {
            line,
            text: `The local: reason "${reason}" is not listed: use ${listedReasons()}`,
          },
        ];
  });
