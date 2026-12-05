/** The sum tokens: a `dimension` that holds `$extensions.kinscape.sum`, a list of tokens and how many times each counts (SC.13 plan D11, SC.15.3 spec D1). */

import type { DtcgTree, SumPart } from '#ks/lib/design/types.ts';

import { cssName } from '#ks/lib/design/css.mts';
import {
  isTree,
  referenceIn,
  resolvedText,
  tokenLeaves,
} from '#ks/lib/design/dtcg.mts';
import { REM_PX } from '#ks/lib/design/groups.mts';

type Carrier = { [key: string]: unknown; $extensions?: unknown };

/** The parts of a sum token, or `undefined` for a token that is not one. */
export const sumOf = (token: Carrier): SumPart[] | undefined =>
  (token.$extensions as { kinscape?: { sum?: SumPart[] } } | undefined)
    ?.kinscape?.sum;

const nameOf = (reference: string): string =>
  cssName(referenceIn(reference)!.split('.'));

const partCss = ({ times = 1, token }: SumPart): string =>
  times === 1 ? `var(${nameOf(token)})` : `${times} * var(${nameOf(token)})`;

/** The sum as CSS: it follows the reader's text size. */
export const sumCss = (parts: SumPart[]): string =>
  `calc(${parts.map(partCss).join(' + ')})`;

const nodeAt = (tree: DtcgTree, path: string): Carrier => {
  const node = path
    .split('.')
    .reduce<unknown>((at, key) => (isTree(at) ? at[key] : undefined), tree);

  if (!isTree(node) || !('$value' in node)) {
    throw new Error(`Unknown token reference {${path}}`);
  }

  return node;
};

/** The px of the parts of the sum at the end of `trail`, the paths that lead to it. */
const sumPx = (tree: DtcgTree, parts: SumPart[], trail: string[]): number =>
  parts.reduce(
    (total, { times = 1, token }) =>
      total + times * pxOf(tree, referenceIn(token)!, trail),
    0
  );

/**
 * The px of the token at `path` at a 16px root. A sum gives its own sum, not its `$value`,
 * so the order of the tokens in the file does not matter. A path that is on `trail` is a cycle.
 */
const pxOf = (tree: DtcgTree, path: string, trail: string[]): number => {
  if (trail.includes(path)) {
    throw new Error(`Token sum cycle: ${[...trail, path].join(' → ')}`);
  }

  const node = nodeAt(tree, path);
  const parts = sumOf(node);

  if (parts !== undefined) {
    return sumPx(tree, parts, [...trail, path]);
  }

  const reference = referenceIn(node.$value);

  if (reference !== undefined) {
    return pxOf(tree, reference, [...trail, path]);
  }

  const text = resolvedText(tree, path);

  return text.endsWith('rem')
    ? Number.parseFloat(text) * REM_PX
    : Number.parseFloat(text);
};

/** The sum tokens, with the path of each. */
const sumsOf = (tree: DtcgTree) =>
  tokenLeaves(tree).flatMap(token => {
    const parts = sumOf(token);

    return parts === undefined ? [] : [{ parts, token }];
  });

/** The tree with the `$value` of each sum token written as the px sum of its parts. A part that names no token throws. */
export const withSums = (tree: DtcgTree): DtcgTree => {
  const written = structuredClone(tree);

  for (const { parts, token } of sumsOf(tree)) {
    const node = token.path.reduce<DtcgTree>(
      (at, key) => at[key] as DtcgTree,
      written
    );

    node.$value = {
      unit: 'px',
      value: sumPx(tree, parts, [token.path.join('.')]),
    };
  }

  return written;
};

/** A sum token whose `$value` is not the sum of its parts, or whose part names no token. */
export const sumProblems = (tree: DtcgTree): string[] =>
  sumsOf(tree).flatMap(({ parts, token }) => {
    const name = token.path.join('.');

    try {
      const wanted = sumPx(tree, parts, [name]);
      const have = token.$value as { value: number };

      return have.value === wanted
        ? []
        : [`${name}: $value is ${have.value}px, the parts give ${wanted}px`];
    } catch (error) {
      return [`${name}: ${(error as Error).message}`];
    }
  });
