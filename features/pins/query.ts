'use client';

import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { PersonId } from '@ks/lib/domain/ids/types.ts';
import type {
  MapPin,
  PersonPins,
  PinDetails,
  PinEditFields,
  TreePins,
  UnmappedPin,
} from '@ks/lib/domain/pins/types.ts';

import { withMapPin } from '@ks/lib/domain/pins/map-pins.mts';
import { readJson } from '@ks/lib/domain/requests/read-json.mts';

/** The JSON of one Pins route. A response that is not OK throws. */
const fetchPinsJson = async <T>(path: string): Promise<T> =>
  readJson<T>(await fetch(path), 'Pins');

/** The Pins and the Unmapped pins of the Viewer's Tree from `/data/pins`. A response that is not OK throws. */
export const fetchPins = (): Promise<TreePins> =>
  fetchPinsJson<TreePins>('/data/pins');

/** The Pins that have a Place, own or inferred, of the cached answer (PIN-10). */
const pinsOf = ({ pins }: TreePins): MapPin[] => pins;

/**
 * The Pins of the Tree. The query loads once for the page (`staleTime: Infinity`) and keeps the
 * whole answer in memory only (NFR-03): the Pins and the Unmapped pins (PIN-10). `usePins` gives the
 * Pins. A save writes its Pin here at once, then reloads the query (`useWritePin`). A save during
 * the first load writes nothing: it cancels that load and starts a new one.
 */
export const usePins = () =>
  useQuery({
    queryFn: fetchPins,
    queryKey: ['pins'],
    select: pinsOf,
    staleTime: Infinity,
  });

/** The Unmapped pins of the cached answer (PIN-10). */
const unmappedOf = ({ unmapped }: TreePins): UnmappedPin[] => unmapped;

/**
 * The Unmapped pins of the Tree. It reads the query of `usePins`, so it shares that cache and sends
 * no request of its own.
 */
export const useUnmappedPins = () =>
  useQuery({
    queryFn: fetchPins,
    queryKey: ['pins'],
    select: unmappedOf,
    staleTime: Infinity,
  });

/**
 * A function that puts a saved Pin in the cached Pins, then loads the Pins again in the
 * background (PIN-01, PIN-02). With no cached Pins it writes nothing, so the cache never holds a
 * partial list. With no Pin it writes nothing and only loads again. If the first load is still in flight, it cancels that load first: TanStack Query
 * lets a reload join a load of a query that has no data, and that load may predate the save. The
 * new load starts after the save, so it holds the Pin. The reload marks each held `['pins', id]`
 * query as stale. The reload excludes the query of the edit fields: its panel is still mounted,
 * and a reload asks again (NFR-10).
 */
export const useWritePin = () => {
  const client = useQueryClient();

  return useCallback(
    (pin?: MapPin) => {
      // A Pin with no Place has no `MapPin`: only the reload then drops its old entry (PIN-10). A
      // Pin with a Place leaves the Unmapped pins at once.
      if (pin !== undefined) {
        client.setQueryData<TreePins>(
          ['pins'],
          tree =>
            tree && {
              pins: withMapPin(tree.pins, pin),
              unmapped: tree.unmapped.filter(({ id }) => id !== pin.id),
            }
        );
      }

      const reload = () =>
        client.invalidateQueries({
          predicate: ({ queryKey }) => queryKey[2] !== 'edit',
          queryKey: ['pins'],
        });
      const first = client.getQueryState(['pins']);

      if (first?.data === undefined && first?.fetchStatus === 'fetching') {
        void client
          .cancelQueries({ exact: true, queryKey: ['pins'] })
          .then(reload);
      } else {
        void reload();
      }
    },
    [client]
  );
};

/**
 * A function that marks the details of each held Pin as stale, such as after a save of the names of
 * a Place (EXP-04). Another Pin at that Place holds the old names and `version` too. The list of a
 * Person holds the Place names too (`['pins', 'person', id]`). It leaves the Pins list and the edit
 * fields alone. A reader that is mounted asks again; with no reader, the next one does.
 */
export const useReloadPinDetails = () => {
  const client = useQueryClient();

  return useCallback(
    () =>
      void client.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey.length === 2 || queryKey[1] === 'person',
        queryKey: ['pins'],
      }),
    [client]
  );
};

/**
 * The Person and their Pins from `/data/people/{id}/pins` (EXP-05). A 404 reads as an unknown
 * Person: the error has `status` 404, and `QueryProvider` does not retry it. With no `id` the query
 * sends no request, so an id that fails validation costs none. The key starts with
 * `['pins']`, so a Pin save marks it as stale (`useWritePin`). The answer stays in memory only
 * (NFR-03).
 */
export const usePersonPins = (id: PersonId | undefined) =>
  useQuery({
    enabled: id !== undefined,
    queryFn: () => fetchPinsJson<PersonPins>(`/data/people/${id}/pins`),
    queryKey: ['pins', 'person', id],
    staleTime: Infinity,
  });

/**
 * Whether any query of the Pins loads: the Pins, a list of a Person or the details of a Pin. A save
 * cancels the first load of the Pins before it loads them again, so for a moment none of these
 * loads. A reader that waits for the end of a save reload waits on this.
 */
export const usePinsFetching = () => useIsFetching({ queryKey: ['pins'] }) > 0;

/** The fields of one Pin for the edit form from `/data/pins/{id}/edit`. A response that is not OK throws. */
export const fetchPinEdit = (id: MapPin['id']): Promise<PinEditFields> =>
  fetchPinsJson<PinEditFields>(`/data/pins/${id}/edit`);

/**
 * The fields of one Pin for the edit form. `gcTime: 0` drops the answer when the form closes, so
 * each "Edit" asks again and reads the current `version`. The key starts with `['pins']`.
 */
export const usePinEdit = (id: MapPin['id']) =>
  useQuery({
    gcTime: 0,
    queryFn: () => fetchPinEdit(id),
    queryKey: ['pins', id, 'edit'],
    staleTime: Infinity,
  });

/** The details of one Pin from `/data/pins/{id}`. A response that is not OK throws. */
export const fetchPinDetails = (id: MapPin['id']): Promise<PinDetails> =>
  fetchPinsJson<PinDetails>(`/data/pins/${id}`);

/**
 * The details of one Pin. The key starts with `['pins']`, so a save marks each held details query
 * as stale (`useWritePin`). The answer stays in memory only (NFR-03).
 */
export const usePinDetails = (id: MapPin['id']) =>
  useQuery({
    queryFn: () => fetchPinDetails(id),
    queryKey: ['pins', id],
    staleTime: Infinity,
  });
