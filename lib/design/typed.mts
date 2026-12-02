/** The typed-token rule: a typed px `size` or `layout` token needs a reason label (SC.15.5 spec D9), and a labelled token is on the form of its reason. */

import type { DtcgToken, DtcgTree } from '#ks/lib/design/types.ts';

import { isTree, referenceIn, tokenLeaves } from '#ks/lib/design/dtcg.mts';
import {
  formText,
  offForm,
  REASONS,
  typedLabels,
} from '#ks/lib/design/reasons.mts';
import { sumOf } from '#ks/lib/design/sums.mts';

/** The groups whose typed px tokens need a label. */
const LABELLED = ['size', 'layout'];

/** The groups whose labelled tokens the form test reads. */
const GROUPS = [...LABELLED, 'focus', 'motion'];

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

/**
 * The typed px tokens of `size` and `layout` with no sum and no reason label, and each labelled typed
 * px token of `size`, `layout`, `focus` and `motion` that is off the form of its reason. One message each.
 */
export const typedTokenProblems = (tree: DtcgTree): string[] =>
  typedDimensions(tree, GROUPS)
    .filter(token => (token.$value as { unit: string }).unit === 'px')
    .flatMap(token => {
      const { $description } = token as { $description?: string };
      const name = token.path.join('.');
      const labelled = REASONS.filter(reason => reason.label !== undefined);
      const reason = labelled.find(row =>
        `${$description}`.startsWith(row.label!)
      );

      if (reason === undefined) {
        return LABELLED.includes(token.path[0])
          ? [
              `${name} holds a typed px: refer to a token, hold a sum, or start its $description with one of ${typedLabels()
                .map(label => `"${label}"`)
                .join(', ')}`,
            ]
          : [];
      }

      const { value } = token.$value as { value: number };

      return offForm(reason, `${value}px`).length > 0
        ? [
            `${name} is a ${reason.name} of ${value}px: a ${reason.name} is ${formText(reason)}`,
          ]
        : [];
    });
