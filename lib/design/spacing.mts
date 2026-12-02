/** The spacing token rule: a token of a spacing name refers to a token or holds a sum (SC.15.3.1 plan D2). */

import type { DtcgTree } from '#ks/lib/design/types.ts';

import { reasonFor } from '#ks/lib/design/reasons.mts';
import { typedDimensions } from '#ks/lib/design/typed.mts';

const NUDGE = reasonFor('nudge')!.label!;

const GROUPS = ['size', 'layout', 'focus', 'motion'];

/** A last key that names a spacing: `popup-gap`, `furniture-top`, `offset`, `pane-y`. */
const SPACING_NAME = /(gap|top|bottom|left|right|inset|offset|lift|-x|-y)$/;

/** The spacing tokens that hold a typed px, other than a 1px nudge. One message each. */
export const spacingTokenProblems = (tree: DtcgTree): string[] =>
  typedDimensions(tree, GROUPS)
    .filter(token => SPACING_NAME.test(token.path.at(-1)!))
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
