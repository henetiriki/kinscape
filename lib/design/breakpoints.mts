/** The named media queries of `breakpoint.$extensions.kinscape.queries`, and the marker comment of each `@media` that uses one (SC.6). */

import ts from 'typescript';

import type { DtcgTree } from '#ks/lib/design/types.ts';

import { isTree, resolvedText } from '#ks/lib/design/dtcg.mts';

/** A condition, its marker and the `{` after it. */
const MEDIA = /@media([^{]*?)\/\* breakpoint: ([^*]*?) \*\/(\s*)\{/g;
const REFERENCES = /\{([^{}]+)\}/g;
const SIZED = /@media[^{]*\b(?:width|height)\b/g;

/** A `.module.css` file or `app/globals.css`: it can hold a marked `@media`. */
export const isStyleFile = (file: string): boolean =>
  file.endsWith('.module.css') || file === 'app/globals.css';

/** A `.ts` or `.tsx` file outside tests, `e2e/` and the generated tokens: it can hold a media query string. */
export const isQueryFile = (file: string): boolean =>
  /\.tsx?$/.test(file) &&
  !/(^|\/)(__tests__|e2e)\//.test(file) &&
  !/\.(test|spec)\.tsx?$/.test(file) &&
  !/(^|\/)tokens\.generated\.ts$/.test(file);

/** A width or height media feature that holds a number, as `(max-width: 40rem)` or `(400px <= width)`. */
const TYPED_FEATURES = [
  /\(\s*(?:min-|max-)?(?:width|height)\s*:[^)\d]*\d/,
  /(?<!\d)\d[\w.]*\s*[<>]=?\s*(?:width|height)/,
  /(?:width|height)\s*[<>]=?\s*\d/,
];

/** One message for each string or template literal in `text` with a hand-typed width or height in a media feature. */
export const queryStringProblems = (file: string, text: string): string[] => {
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
  const problems: string[] = [];
  const check = (node: ts.Node, value: string) => {
    if (TYPED_FEATURES.some(feature => feature.test(value))) {
      problems.push(
        `${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}: a media query string has a hand-typed width or height: use a query of the breakpoint group`
      );
    }
  };
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      check(node, node.text);
    } else if (ts.isTemplateExpression(node)) {
      check(
        node,
        [
          node.head.text,
          ...node.templateSpans.map(span => span.literal.text),
        ].join(' ')
      );
    }

    ts.forEachChild(node, visit);
  };

  visit(source);

  return problems;
};

/** Each named query of `tokens`, with the width and height references resolved. */
export const queriesOf = (tokens: DtcgTree): Record<string, string> => {
  const queries = (
    (tokens.breakpoint as DtcgTree | undefined)?.$extensions as
      { kinscape?: { queries?: Record<string, string> } } | undefined
  )?.kinscape?.queries;

  return Object.fromEntries(
    Object.entries(isTree(queries) ? queries : {}).map(([name, query]) => [
      name,
      String(query).replace(REFERENCES, (_, path: string) =>
        resolvedText(tokens, path)
      ),
    ])
  );
};

const lineOf = (text: string, at: number): number =>
  text.slice(0, at).split('\n').length;

/** One message for each width or height `@media` in `text` that has no marker, an unknown marker, or a condition that differs from the list. */
export const mediaProblems = (
  file: string,
  text: string,
  queries: Record<string, string>
): string[] => {
  const marked = new Set<number>();
  const problems: string[] = [];

  for (const match of text.matchAll(MEDIA)) {
    marked.add(match.index);

    const [, condition, name] = match;
    const at = `${file}:${lineOf(text, match.index)}`;

    if (!Object.hasOwn(queries, name)) {
      problems.push(`${at}: unknown breakpoint marker "${name}"`);
    } else if (condition.trim() !== queries[name]) {
      problems.push(
        `${at}: the condition of breakpoint "${name}" is not "${queries[name]}"`
      );
    }
  }

  for (const match of text.matchAll(SIZED)) {
    if (!marked.has(match.index)) {
      problems.push(
        `${file}:${lineOf(text, match.index)}: @media on a width or height has no \`/* breakpoint: name */\` marker`
      );
    }
  }

  return problems;
};

/** `text` with the condition of each marked `@media` written from `queries`. */
export const withQueries = (
  text: string,
  queries: Record<string, string>
): string =>
  text.replace(MEDIA, (_, __, name: string, space: string) => {
    if (!Object.hasOwn(queries, name)) {
      throw new Error(`unknown breakpoint marker "${name}"`);
    }

    return `@media ${queries[name]} /* breakpoint: ${name} */${space}{`;
  });
