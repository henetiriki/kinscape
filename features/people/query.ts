'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type { ParentLink } from '@ks/lib/domain/relationships/types.ts';

import { requestError } from '@ks/lib/domain/requests/request-error.mts';

/** The Persons of the Viewer's Tree from `/data/people`. A response that is not OK throws. */
export const fetchPeople = async (): Promise<PersonSummary[]> => {
  const response = await fetch('/data/people');

  if (!response.ok) {
    throw requestError('People', response.status);
  }

  return (await response.json()) as PersonSummary[];
};

/**
 * The biological and adoptive parent links of the Viewer's Tree from `/data/parent-links`. A
 * response that is not OK throws.
 */
export const fetchParentLinks = async (): Promise<ParentLink[]> => {
  const response = await fetch('/data/parent-links');

  if (!response.ok) {
    throw requestError('Parent links', response.status);
  }

  return (await response.json()) as ParentLink[];
};

/**
 * Marks the parent links as stale after a Relationship save. A reader that is mounted, such as the
 * map, asks again (EXP-03).
 */
export const useReloadParentLinks = () => {
  const client = useQueryClient();

  return () => void client.invalidateQueries({ queryKey: ['parent-links'] });
};

/**
 * The parent links of the Tree, for the Branch filter. It holds them as `usePeople` holds the
 * Persons: in memory only (NFR-03), with `gcTime: 0` and `staleTime: Infinity`.
 */
export const useParentLinks = () =>
  useQuery({
    gcTime: 0,
    queryFn: fetchParentLinks,
    queryKey: ['parent-links'],
    staleTime: Infinity,
  });

/**
 * Marks the Persons as stale after a Person save. A reader that is mounted, such as the map, asks
 * again. With no reader, the query is already gone.
 */
export const useReloadPeople = () => {
  const client = useQueryClient();

  return () => void client.invalidateQueries({ queryKey: ['people'] });
};

/**
 * The Persons of the Tree. The map holds the query while it is mounted, so a form that opens reads
 * the same Persons and sends no request (`staleTime: Infinity`). A Person save marks them as stale
 * (`useReloadPeople`). With `gcTime: 0` the query drops the Persons when its last reader unmounts,
 * so the next reader asks again. The Persons stay in memory only (NFR-03).
 */
export const usePeople = () =>
  useQuery({
    gcTime: 0,
    queryFn: fetchPeople,
    queryKey: ['people'],
    staleTime: Infinity,
  });
