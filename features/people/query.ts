'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type { NamedPlace } from '@ks/lib/domain/places/types.ts';
import type { ParentLink } from '@ks/lib/domain/relationships/types.ts';

import { readJson } from '@ks/lib/domain/requests/read-json.mts';

const PEOPLE_KEY = ['people'] as const;
const PARENT_LINKS_KEY = ['parent-links'] as const;
const PLACES_KEY = ['places'] as const;

/**
 * The settings of each query of Tree data here. A reader that is mounted holds the data, so a form
 * that opens sends no request (`staleTime: Infinity`). With `gcTime: 0` the query drops the data
 * when its last reader unmounts, so the next reader asks again. The data stays in memory only
 * (NFR-03).
 */
const HELD = { gcTime: 0, staleTime: Infinity } as const;

/**
 * A function that marks a query as stale after a save. A reader that is mounted, such as the map,
 * asks again. With no reader, the query is already gone.
 */
const useReload = (queryKey: readonly string[]) => {
  const client = useQueryClient();

  // A stable function: `useSave` lists it as a dependency.
  return useCallback(
    () => void client.invalidateQueries({ queryKey }),
    [client, queryKey]
  );
};

/** The Persons of the Viewer's Tree from `/data/people`. A response that is not OK throws. */
export const fetchPeople = async (): Promise<PersonSummary[]> =>
  readJson(await fetch('/data/people'), 'People');

/**
 * The biological and adoptive parent links of the Viewer's Tree from `/data/parent-links`. A
 * response that is not OK throws.
 */
export const fetchParentLinks = async (): Promise<ParentLink[]> =>
  readJson(await fetch('/data/parent-links'), 'Parent links');

/** The named Places of the Viewer's Tree from `/data/places`. A response that is not OK throws. */
export const fetchPlaces = async (): Promise<NamedPlace[]> =>
  readJson(await fetch('/data/places'), 'Places');

/** Marks the named Places as stale after a Pin save, which can name a Place (EXP-04). */
export const useReloadPlaces = () => useReload(PLACES_KEY);

/** Marks the parent links as stale after a Relationship save (EXP-03). */
export const useReloadParentLinks = () => useReload(PARENT_LINKS_KEY);

/** Marks the Persons as stale after a Person save. */
export const useReloadPeople = () => useReload(PEOPLE_KEY);

const useHeld = <Data>(
  queryKey: readonly string[],
  queryFn: () => Promise<Data>
) => useQuery({ ...HELD, queryFn, queryKey });

/** The named Places of the Tree, for the map search (EXP-04). */
export const usePlaces = () => useHeld(PLACES_KEY, fetchPlaces);

/** The parent links of the Tree, for the Branch filter. */
export const useParentLinks = () => useHeld(PARENT_LINKS_KEY, fetchParentLinks);

/** The Persons of the Tree, for the map and the forms. */
export const usePeople = () => useHeld(PEOPLE_KEY, fetchPeople);
