/** The typed-token rule: a typed px `size` or `layout` token needs a reason label (SC.15.5 spec D9). */

import type { DtcgTree } from '#ks/lib/design/types.ts';

import { isTree, referenceIn, tokenLeaves } from '#ks/lib/design/dtcg.mts';
import { sumOf } from '#ks/lib/design/sums.mts';

const GROUPS = ['size', 'layout'];

export const NUDGE = 'A nudge:';

/** The labels that start the `$description` of a typed px token: its reason. */
export const REASONS = [NUDGE, 'A shape:', 'A drawing:', 'A floor:'];

/** The `size` and `layout` tokens that hold a typed px, with no sum and no reason label. One message each. */
export const typedTokenProblems = (tree: DtcgTree): string[] =>
  GROUPS.flatMap(group => {
    const node = tree[group];

    return isTree(node) ? tokenLeaves(node, [group]) : [];
  })
    .filter(
      token =>
        token.$type === 'dimension' &&
        referenceIn(token.$value) === undefined &&
        (token.$value as { unit: string }).unit === 'px' &&
        sumOf(token) === undefined
    )
    .filter(token => {
      const { $description } = token as { $description?: string };

      return !REASONS.some(reason => `${$description}`.startsWith(reason));
    })
    .map(
      token =>
        `${token.path.join('.')} holds a typed px: refer to a token, hold a sum, or start its $description with one of ${REASONS.map(reason => `"${reason}"`).join(', ')}`
    );
