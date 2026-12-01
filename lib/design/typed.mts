/** The typed-token rule: a typed px `size` or `layout` token needs a reason label (SC.15.5 spec D9). */

import type { DtcgToken, DtcgTree } from '#ks/lib/design/types.ts';

import { isTree, referenceIn, tokenLeaves } from '#ks/lib/design/dtcg.mts';
import { reasonFor, typedLabels } from '#ks/lib/design/reasons.mts';
import { sumOf } from '#ks/lib/design/sums.mts';

const GROUPS = ['size', 'layout'];

const SHAPE = reasonFor('shape')!.label!;

/** The `dimension` tokens of `groups` that hold a typed value: each refers to no token and holds no sum. */
export const typedDimensions = (
  tree: DtcgTree,
  groups: string[]
): DtcgToken[] =>
  groups
    .flatMap(group => {
      const node = tree[group];

      return isTree(node) ? tokenLeaves(node, [group]) : [];
    })
    .filter(
      token =>
        token.$type === 'dimension' &&
        referenceIn(token.$value) === undefined &&
        sumOf(token) === undefined
    );

/** The `size` and `layout` tokens that hold a typed px, with no sum and no reason label. One message each. An "A shape:" token off the 4px grid fails too. */
export const typedTokenProblems = (tree: DtcgTree): string[] =>
  typedDimensions(tree, GROUPS)
    .filter(token => (token.$value as { unit: string }).unit === 'px')
    .flatMap(token => {
      const { $description } = token as { $description?: string };
      const name = token.path.join('.');
      const labels = typedLabels();

      if (!labels.some(label => `${$description}`.startsWith(label))) {
        return [
          `${name} holds a typed px: refer to a token, hold a sum, or start its $description with one of ${labels.map(label => `"${label}"`).join(', ')}`,
        ];
      }

      const { value } = token.$value as { value: number };

      return `${$description}`.startsWith(SHAPE) && value % 4 !== 0
        ? [`${name} is a shape of ${value}px: a shape is px on the 4px grid`]
        : [];
    });
