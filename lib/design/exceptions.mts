/** The lines of `npm run sizes`: each exception to the scales, as `<place>: <value> (<reason>)`. */

import type { DtcgTree } from '#ks/lib/design/types.ts';

import { tokenLeaves, tokenText } from '#ks/lib/design/dtcg.mts';
import { localValues } from '#ks/lib/design/local.mts';
import { typedLabels } from '#ks/lib/design/reasons.mts';
import { STYLE_WIDTH } from '#ks/lib/design/sizes.mts';

/** The CSS local values of a file, with their values. */
export const localLines = (file: string, css: string): string[] =>
  localValues(css).map(
    ({ line, name, reason, value }) =>
      `${file}:${line}: ${name} ${value} (${reason})`
  );

/** The tokens with a reason label or a "no step fits" reason, as their CSS text and their `$description`. */
export const typedLines = (tree: DtcgTree): string[] => {
  const labels = typedLabels();

  return tokenLeaves(tree).flatMap(token => {
    const description = (token as { $description?: unknown }).$description;

    return typeof description === 'string' &&
      (labels.some(label => description.startsWith(label)) ||
        description.includes('no step fits'))
      ? [`${token.path.join('.')}: ${tokenText(token)} (${description})`]
      : [];
  });
};

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

const lineOf = (text: string, at: number): number =>
  text.slice(0, at).split('\n').length;

/** The index of the `}` that closes the `{` at `open`. A `${…}` of a template string is balanced, so it does not end the count. */
const closeOf = (text: string, open: number): number => {
  let depth = 0;

  for (let at = open; at < text.length; at++) {
    depth += Number(text[at] === '{') - Number(text[at] === '}');

    if (depth === 0) return at;
  }

  return text.length;
};

/** The index of the `{` that opens the object around `at`. */
const openOf = (text: string, at: number): number => {
  let depth = 0;

  for (let back = at; back >= 0; back--) {
    if (text[back] === '}') depth++;
    else if (text[back] === '{') {
      if (depth === 0) return back;

      depth--;
    }
  }

  return 0;
};

type Mark = { at: number; own: string; style: string; tag: string };

const htmlMarks = (text: string): Mark[] =>
  [...text.matchAll(/data-own="([^"]*)"/g)].map(match => {
    const start = text.lastIndexOf('<', match.index);
    const end = text.indexOf('>', match.index);
    const tag = text.slice(start, end < 0 ? text.length : end);

    return {
      at: match.index,
      own: match[1],
      style: /\sstyle="([^"]*)"/.exec(tag)?.[1] ?? '',
      tag: /^<([\w-]+)/.exec(tag)?.[1] ?? '',
    };
  });

const scriptMarks = (text: string): Mark[] =>
  [...text.matchAll(/'data-own':\s*'([^']*)'/g)].map(match => {
    const open = openOf(text, match.index);
    const props = text.slice(open, closeOf(text, open) + 1);
    const styleAt = /\bstyle:\s*\{/.exec(props);
    const styleOpen =
      styleAt === null ? -1 : styleAt.index + styleAt[0].length - 1;

    return {
      at: match.index,
      own: match[1],
      style:
        styleOpen < 0
          ? ''
          : props.slice(styleOpen, closeOf(props, styleOpen) + 1),
      tag:
        /\bh\(\s*['"]([\w-]+)['"]\s*,\s*$/.exec(text.slice(0, open))?.[1] ?? '',
    };
  });

/** Each `data-own` mark of a board file, as `<file>:<line>: <tag> <style> (<reason>)`. The style is cut to 60 characters. */
export const boardLines = (file: string, text: string): string[] =>
  [...htmlMarks(text), ...scriptMarks(text)]
    .toSorted((a, b) => a.at - b.at)
    .map(
      ({ at, own, style, tag }) =>
        `${file}:${lineOf(text, at)}: ${tag} ${oneLine(style).slice(0, STYLE_WIDTH)} (${own})`
    );
