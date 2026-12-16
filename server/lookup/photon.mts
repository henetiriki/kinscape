import { z } from 'zod';

import type { AddressLookup, Suggestion } from '#ks/lib/domain/places/types.ts';

import { inMaxBounds, MAX_BOUNDS } from '#ks/lib/domain/map/view.mts';
import { precisionOf } from '#ks/lib/domain/places/osm-precision.mts';
import { err, ok } from '#ks/lib/domain/result/result.mts';

const URL_BASE = 'https://photon.komoot.io/api/';
const TIMEOUT_MS = 5000;
const LIMIT = 5;
const CLIENT = 'KinScape';
const [[west, south], [east, north]] = MAX_BOUNDS;
const BBOX = [west, south, east, north].join(',');

const feature = z.object({
  geometry: z.object({
    coordinates: z.tuple([z.number(), z.number()], z.unknown()),
    type: z.literal('Point'),
  }),
  properties: z.object({
    city: z.string().optional(),
    housenumber: z.string().optional(),
    name: z.string().optional(),
    osm_key: z.string().default(''),
    osm_value: z.string().default(''),
    state: z.string().optional(),
    street: z.string().optional(),
  }),
});

const answer = z.object({ features: z.array(z.unknown()) });

/** `name`, or else the house number and the street. A result with neither has no name. */
const nameOf = ({
  housenumber,
  name,
  street,
}: z.output<typeof feature>['properties']): string | undefined => {
  if (name !== undefined && name !== '') {
    return name;
  }

  if (street === undefined || street === '') {
    return undefined;
  }

  return [housenumber, street].filter(Boolean).join(' ');
};

/** The suggestion of one feature, or `undefined` for a feature with no valid point or no name. */
const suggestionOf = (raw: unknown): Suggestion | undefined => {
  const parsed = feature.safeParse(raw);

  if (!parsed.success) {
    return undefined;
  }

  const { geometry, properties } = parsed.data;
  const [longitude, latitude] = geometry.coordinates;
  const name = nameOf(properties);

  if (name === undefined || !inMaxBounds({ latitude, longitude })) {
    return undefined;
  }

  return {
    latitude,
    longitude,
    name,
    precision: precisionOf(properties.osm_key, properties.osm_value),
    ...(properties.state === undefined ? {} : { province: properties.state }),
    ...(properties.city === undefined ? {} : { town: properties.city }),
  };
};

type Options = { fetch?: typeof globalThis.fetch };

/**
 * An AddressLookup over the public Photon service (PIN-01). It sends the address, the limit and the
 * map box, with no language, so Photon gives its default name. A failure of any kind gives
 * `unavailable`. It writes no log, and no error carries the address.
 */
export const photonLookup = ({
  fetch: send = (url, init) => globalThis.fetch(url, init),
}: Options = {}): AddressLookup => ({
  find: async address => {
    const url = new URL(URL_BASE);

    url.search = new URLSearchParams({
      bbox: BBOX,
      limit: String(LIMIT),
      q: address,
    }).toString();

    try {
      const response = await send(url, {
        headers: { 'User-Agent': CLIENT },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (!response.ok) {
        await response.body?.cancel();

        return err('unavailable');
      }

      const parsed = answer.safeParse(await response.json());

      if (!parsed.success) {
        return err('unavailable');
      }

      return ok(
        parsed.data.features
          .map(suggestionOf)
          .filter(item => item !== undefined)
          .slice(0, LIMIT)
      );
    } catch {
      return err('unavailable');
    }
  },
});
