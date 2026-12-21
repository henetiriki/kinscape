import { useEffect, useState } from 'react';

import type { LoadState } from '@ks/features/map/types';

import { motionMs } from '@ks/design/tokens.generated.ts';

/** The wait before the card shows: 500 ms. */
const DELAY = motionMs.read * 0.125;

/**
 * The state of the first load of the map. `percent` is the share of files that have loaded while
 * the "Loading the map" card shows, else `undefined`. The card shows if the map is not ready after
 * the delay. It goes when the map is ready or the boundary file failed, and never shows again, so a
 * retry shows none. `onLoad` goes to `MapView`.
 */
export const useFirstLoad = (boundariesFailed: boolean) => {
  const [load, setLoad] = useState<LoadState>({ done: 0, total: 1 });
  const [waited, setWaited] = useState(false);
  const [over, setOver] = useState(false);
  const ready = load === 'ready';

  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), DELAY);

    return () => clearTimeout(timer);
  }, []);

  // The card shows no more after the first load ends, so the retry of a failed file shows none.
  if ((ready || boundariesFailed) && !over) setOver(true);

  const showing = waited && !over && !ready && !boundariesFailed;
  const percent = load === 'ready' ? 100 : (load.done / load.total) * 100;

  return { onLoad: setLoad, percent: showing ? percent : undefined };
};
