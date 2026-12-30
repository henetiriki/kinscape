'use client';

import type { ReactNode } from 'react';

import { useCallback, useMemo, useState } from 'react';

import type { PolityLookup } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';

import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { POLITIES_SOURCE } from '@ks/features/map/layers/polities';
import { politiesAt } from '@ks/lib/domain/boundaries/polities-at.mts';
import { lookupOf } from '@ks/lib/domain/map/features.mts';
import { chainOn, oneLineName } from '@ks/lib/domain/pins/chain.mts';

type Point = { latitude: number; longitude: number };

/** The lookup: still loading, failed to load, or the Boundary versions and names. */
type State = 'failed' | 'loading' | PolityLookup;

/**
 * The chain rows of a point on the Map date (MAP-07). `lookupSource` goes to `MapView`, which gives
 * `onData` the `polities` data once it loads. `chainAt` gives the rows for a point: the `LoadingBar`
 * while the data loads, and no node if the load failed. `failed` is true after a failed load until
 * `retry`, which the caller pairs with a new load of the file; `attempt` counts the retries.
 */
export const useChain = (mapDay: Day) => {
  const [state, setState] = useState<State>('loading');
  const [attempt, setAttempt] = useState(0);
  const onData = useCallback(
    // The `polities` source holds what `boundaryFile` built. `lookupOf` reads its features, `names`, `parents` and `types`.
    (data: GeoJSON.GeoJSON) =>
      setState(lookupOf(data as Parameters<typeof lookupOf>[0])),
    []
  );
  const onError = useCallback(() => setState('failed'), []);
  const lookupSource = useMemo(
    () => ({ attempt, id: POLITIES_SOURCE, onData, onError }),
    [attempt, onData, onError]
  );
  /** Waits for the data of a new load. The caller loads the file again. */
  const retry = useCallback(() => {
    setState('loading');
    setAttempt(count => count + 1);
  }, []);

  const chainAt = (point: Point): ReactNode => {
    if (state === 'failed') return undefined;

    return (
      <ChainRows
        rows={state === 'loading' ? 'loading' : chainOn(point, mapDay, state)}
      />
    );
  };

  /**
   * The name of the first Polity at the point, marked if it is an area (M4.2.7 D6). A district comes first,
   * then the colony (M4.6.5). Two contested claims give both names. It is `undefined` while the data loads, after a failed load or with no Polity
   * (D5, D12).
   */
  const polityAt = useCallback(
    (point: Point): string | undefined =>
      typeof state === 'string'
        ? undefined
        : oneLineName(politiesAt(point, mapDay, state)),
    [mapDay, state]
  );

  return {
    attempt,
    chainAt,
    failed: state === 'failed',
    lookupSource,
    polityAt,
    retry,
  };
};
