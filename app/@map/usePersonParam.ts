'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';

type Open = {
  id: string;
  /** The name of a name press; none after a load from the URL, so the loading view shows a bar (#1481 D3). */
  name?: string;
};

/**
 * Writes `?person=<id>` to the address bar with a history replace (D2 A). The other parameters and
 * the hash stay. The state argument is `null`: Next.js then adds its own history state and syncs
 * the URL with `useSearchParams` and its router. A state that holds `__NA` skips that sync.
 */
const writeParam = (id: string | undefined) => {
  const { hash, pathname, search } = window.location;
  const query = new URLSearchParams(search);

  if (id === undefined) query.delete('person');
  else query.set('person', id);

  const text = query.toString();
  const queryPart = text === '' ? '' : `?${text}`;

  window.history.replaceState(null, '', `${pathname}${queryPart}${hash}`);
};

/**
 * The Person of the open panel (EXP-05, MAP-10). The URL holds the id as `?person=<id>`. A change of
 * the URL that this hook did not make, such as a link of the People list, also opens the panel. The
 * hook also keeps the id in state. Then the panel shows the new Person before `useSearchParams`
 * changes. `id` is the raw text: a caller validates it.
 */
export const usePersonParam = () => {
  const fromUrl = useSearchParams().get('person') ?? undefined;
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
