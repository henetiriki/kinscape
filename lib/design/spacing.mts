/** The spacing token rule: a token of a spacing name refers to a token or holds a sum (SC.15.3.1 plan D2). */

import type { DtcgTree } from '#ks/lib/design/types.ts';

import { isTree, referenceIn, tokenLeaves } from '#ks/lib/design/dtcg.mts';
import { sumOf } from '#ks/lib/design/sums.mts';
import { NUDGE } from '#ks/lib/design/typed.mts';

const GROUPS = ['size', 'layout', 'focus', 'motion'];

/** A last key that names a spacing: `popup-gap`, `furniture-top`, `offset`, `pane-y`. */
const SPACING_NAME = /(gap|top|bottom|left|right|inset|offset|lift|-x|-y)$/;

/** The spacing tokens that hold a typed px, other than a 1px nudge. One message each. */
export const spacingTokenProblems = (tree: DtcgTree): string[] =>
  GROUPS.flatMap(group => {
    const node = tree[group];

    return isTree(node) ? tokenLeaves(node, [group]) : [];
  })
    .filter(
      token =>
        token.$type === 'dimension' &&
        SPACING_NAME.test(token.path.at(-1)!) &&
        referenceIn(token.$value) === undefined &&
        sumOf(token) === undefined
    )
    .filter(token => {
      const { unit, value } = token.$value as { unit: string; value: number };
      const { $description } = token as { $description?: string };

      return !(
        unit === 'px' &&
        value === 1 &&
        `${$description}`.startsWith(NUDGE)
      );
    })
    .map(
      token =>
        `${token.path.join('.')} is a spacing token: refer to a token, hold a sum, or be a 1px token with a $description that starts with "A nudge:"`
    );
