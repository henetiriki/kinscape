import type { RefObject } from 'react';

import { useEffect } from 'react';

import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { Precision } from '@ks/lib/domain/map/types';

import { takesShortcut } from '@ks/app/components/foundation/shortcut';
import { BIG_STEP, stepDay } from '@ks/lib/domain/map/map-date.mts';

// The physical keys, so Shift+comma still steps where it types `;`.
const SIGNS: Record<string, number> = { Comma: -1, Period: 1 };

/** `,` and `.` step the Map date back and forward from anywhere on the page, and Shift steps ten. The dock must be on screen: an inert dock (People) leaves the key. */
export const useDateKeys = (
  dock: RefObject<HTMLElement | null>,
  day: Day,
  precision: Precision,
  lastDay: Day,
  onChange: (day: Day) => void
) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const sign = SIGNS[event.code];

      if (
        sign === undefined ||
        !takesShortcut(event, dock.current) ||
        // An open modal or menu holds the focus.
        (event.target instanceof Element &&
          event.target.closest('dialog, [role=menu]'))
      )
        return;

      event.preventDefault();
      onChange(
        stepDay(day, precision, sign * (event.shiftKey ? BIG_STEP : 1), lastDay)
      );
    };

    document.addEventListener('keydown', onKey);

    return () => document.removeEventListener('keydown', onKey);
  }, [dock, day, precision, lastDay, onChange]);
};
