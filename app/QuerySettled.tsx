'use client';

import { useIsFetching } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * A hidden marker for the browser tests: it shows once the page has hydrated and no query is in
 * flight. Next inlines `NEXT_PUBLIC_E2E` at build time, so a production build renders nothing. The
 * server HTML and the hydration render have no marker; the render after the hydration has it. By
 * then each `useQuery` of a mounted component has started its fetch.
 */
export const QuerySettled = () => {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  const fetching = useIsFetching();

  if (process.env.NEXT_PUBLIC_E2E !== '1' || !hydrated || fetching > 0) {
    return null;
  }

  return <span data-e2e-settled hidden />;
};
