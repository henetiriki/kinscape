'use client';

import type { KeyboardEvent } from 'react';

import { useState } from 'react';

/**
 * The open state and active row of a list that a text field drives. `onKeyDown` handles Down, Up
 * and Enter (a pick closes the list), and returns `true` for a key that it used. `onEscape` closes
 * an open list on Esc, for a field that sits in a panel; a field with its own Esc step skips it.
 * `onType` resets the active row and opens the list. `active` is `-1` while the list is closed or has no
 * active row. `initialOpen` starts the list open, as a card shows it.
 */
export const useListKeys = (
  count: number,
  onPick: (index: number) => void,
  initialOpen = false
) => {
  const [open, setOpen] = useState(initialOpen);
  const [index, setIndex] = useState(-1);
  const active = open && index < count ? index : -1;

  const move = (step: -1 | 1) => {
    setOpen(true);
    // On a closed list, Down starts at the first row and Up at the last.
    const fresh = step === 1 ? -1 : 0;
    const from = active >= 0 ? active : fresh;

    setIndex((from + step + count) % count);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (count > 0) move(event.key === 'ArrowDown' ? 1 : -1);
      else setOpen(true);

      return true;
    }

    if (event.key === 'Enter' && active >= 0) {
      // In a form, Enter would also submit.
      event.preventDefault();
      onPick(active);
      setOpen(false);

      return true;
    }

    return false;
  };
  // Esc on an open list closes it and stops the key. The panel that holds the field stays open: its
  // native `document` listener reads `defaultPrevented`, and `stopPropagation` does not stop a
  // listener on the same node.
  const onEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return false;

    event.preventDefault();
    event.stopPropagation();
    setOpen(false);

    return true;
  };
  const onType = () => {
    setIndex(-1);
    setOpen(true);
  };
  // A list that an answer opens, not a key: the first row is active.
  const onShow = () => {
    setIndex(0);
    setOpen(true);
  };

  return { active, onEscape, onKeyDown, onShow, onType, open, setOpen };
};
