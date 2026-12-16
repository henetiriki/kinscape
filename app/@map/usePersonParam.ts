'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';

/** The query parameter that holds the id of the Person of the open panel (D2 A). */
const PARAM = 'person';

type Open = {
  id: string;
  /** The name of a name press; none after a load from the URL, so the loading view shows a bar (#1481 D3). */
  name?: string;
};

/** Writes the parameter to the address bar with a history replace, which Next.js syncs with `useSearchParams`. */
const writeParam = (id: string | undefined) => {
  const url = new URL(window.location.href);

  if (id === undefined) url.searchParams.delete(PARAM);
  else url.searchParams.set(PARAM, id);

  window.history.replaceState(window.history.state, '', url);
};

/**
 * The Person of the open panel (EXP-05, MAP-10). The URL holds the id as `?person=<id>`. A change of
 * the URL that this hook did not make, such as a link of the People list, also opens the panel. The
 * hook keeps the id in state too, so the panel does not show the old Person for the frames between
 * the history replace and the update of `useSearchParams`. `id` is the raw text: a caller validates it.
 */
export const usePersonParam = () => {
  const fromUrl = useSearchParams().get(PARAM) ?? undefined;
  const [seen, setSeen] = useState(fromUrl);
  const [open, setOpen] = useState<Open | undefined>(
    fromUrl === undefined ? undefined : { id: fromUrl }
  );

  // A URL that differs from the state, and that this hook did not write, replaces the state.
  if (fromUrl !== seen) {
    setSeen(fromUrl);

    if (fromUrl !== open?.id) {
      setOpen(fromUrl === undefined ? undefined : { id: fromUrl });
    }
  }

  const show = useCallback((id: string, name?: string) => {
    setOpen({ id, name });
    writeParam(id);
  }, []);
  const close = useCallback(() => {
    setOpen(undefined);
    writeParam(undefined);
  }, []);

  return { close, id: open?.id, name: open?.name, show };
};
