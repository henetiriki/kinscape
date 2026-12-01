/** Local values: a custom property that holds one part's own size, with a reason from a short list. */

import type { LiteralProblem, LocalValue } from '#ks/lib/design/types.ts';

import { declarations, isSpacing } from '#ks/lib/design/groups.mts';
import {
  formText,
  isListedFor,
  lengthsOf,
  listedReasons,
  offForm,
  reasonFor,
} from '#ks/lib/design/reasons.mts';

const LOCAL = /\/\*\s*local:(.*?)\*\//;
const OWN = /\/\*\s*own:(.*?)\*\//;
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

type Declaration = ReturnType<typeof declarations>[number];

/** The property that reads `name` in a declaration: a `font` shorthand reads it as a size, or as the line after the `/`. */
const readerOf = (property: string, value: string, name: string): string =>
  property !== 'font'
    ? property
    : new RegExp(`/\\s*var\\(${name}(?![\\w-])`).test(value)
      ? 'line-height'
      : 'font-size';

/**
 * The properties that read `name` and are outside `reads`. A custom property that reads it is
 * followed to the properties that read that one. `seen` stops a loop.
 */
const strayReaders = (
  name: string,
  reads: (property: string) => boolean,
  all: Declaration[],
  seen: Set<string>
): string[] =>
  all
    .filter(({ value }) => new RegExp(`var\\(${name}(?![\\w-])`).test(value))
    .flatMap(({ property: written, value }) => {
      const property = readerOf(written, value, name);

      if (reads(property)) return [];

      if (!property.startsWith('--')) return [property];

      if (seen.has(property)) return [];

      seen.add(property);

      return strayReaders(property, reads, all, seen);
    });

const EM = /^-?[\d.]+em$/;

/** The local values that a property outside the row of the reason reads, or that are off its form. */
const reasonProblems = (css: string): LiteralProblem[] => {
  const all = declarations(css);

  return localValues(css).flatMap(({ line, name, reason, value }) => {
    const row = isListedFor(reason, 'local') ? reasonFor(reason) : undefined;

    if (row === undefined) return [];

    const off = offForm(row, value);

    if (off.length > 0) {
      return [
        {
          line,
          text: `The local value ${name} is ${off[0]}, off the form of ${reason} (${formText(row)}): use a token`,
        },
      ];
    }

    // An em length holds in any property.
    if (row.em && lengthsOf(value).every(length => EM.test(length))) return [];

    const stray = [
      ...new Set(strayReaders(name, row.reads, all, new Set([name]))),
    ];

    if (stray.length === 0) return [];

    return [
      {
        line,
        text: stray.every(isSpacing)
          ? `The local value ${name} is a spacing value: use a space token`
          : `The local value ${name} is read by ${stray.join(', ')}, outside the properties of ${reason}: use a token`,
      },
    ];
  });
};

/** The problems of the local values of one `.module.css` file. */
export const localProblems = (css: string): LiteralProblem[] => [
  ...commentProblems(css),
  ...reasonProblems(css),
];

const commentProblems = (css: string): LiteralProblem[] =>
  css.split('\n').flatMap((row, index): LiteralProblem[] => {
    const line = index + 1;
    const own = OWN.exec(row)?.[1]?.trim();
    const reason = LOCAL.exec(row)?.[1]?.trim();

    if (own !== undefined) {
      return [
        {
          line,
          text: `The own: reason "${own}" is not listed: use ${listedReasons('local')}`,
        },
      ];
    }

    if (reason === undefined) return [];

    if (!PROPERTY.test(row)) {
      return [{ line, text: 'The local: comment is not on a custom property' }];
    }

    if (reason === '')
      return [{ line, text: 'The local: comment has no reason' }];

    return isListedFor(reason, 'local')
      ? []
      : [
          {
            line,
            text: `The local: reason "${reason}" is not listed: use ${listedReasons('local')}`,
          },
        ];
  });
