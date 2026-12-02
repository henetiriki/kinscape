/** The spacing token rule: a token of a spacing name refers to a token or holds a sum (SC.15.3.1 plan D2). */

import type { DtcgTree } from '#ks/lib/design/types.ts';

import { reasonFor } from '#ks/lib/design/reasons.mts';
import { typedDimensions } from '#ks/lib/design/typed.mts';

const NUDGE = reasonFor('nudge')!.label!;

const GROUPS = ['size', 'layout', 'focus', 'motion'];

/** A last key that names a spacing: `popup-gap`, `furniture-top`, `offset`, `pane-y`. */
const SPACING_NAME = /(gap|top|bottom|left|right|inset|offset|lift|-x|-y)$/;

/** The spacing tokens that hold a typed value, other than a px nudge. The typed check reads the form of a px nudge, so a nudge in another unit fails here. One message each. */
export const spacingTokenProblems = (tree: DtcgTree): string[] =>
  typedDimensions(tree, GROUPS)
    .filter(token => SPACING_NAME.test(token.path.at(-1)!))
    .filter(token => {
      const { $description } = token as { $description?: string };
      const { unit } = token.$value as { unit: string };

      return !(unit === 'px' && `${$description}`.startsWith(NUDGE));
    })
    .map(
      token =>
        `${token.path.join('.')} is a spacing token: refer to a token, hold a sum, or be a 1px token with a $description that starts with "A nudge:"`
    );
