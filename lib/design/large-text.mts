/** The 200% text check: the outcome of one screen and width. */

import type { LargeTextResult } from '#ks/lib/design/types.ts';

/** The two sizes of design/screens.json that the 200% check opens. */
export const SIZES = [
  { height: 900, width: 1440 },
  { height: 844, width: 392 },
];

/** Fails a screen with problems. Else it passes. */
export const verdictFor = (
  screen: string,
  width: number,
  problems: string[]
): LargeTextResult =>
  problems.length > 0
    ? {
        ok: false,
        text: `${screen} at ${width}px fails at 200% text: ${problems.join('; ')}`,
      }
    : { ok: true, text: '' };
