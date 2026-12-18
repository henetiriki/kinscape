import type { AddressLookup, Suggestion } from '#ks/lib/domain/places/types.ts';

import { ok } from '#ks/lib/domain/result/result.mts';

const EASTERN_CAPE = 'Eastern Cape';

/** The three rows of the lookup boards, so the address field stays in view. The points are synthetic and lie inside `MAX_BOUNDS`. */
const GRAAFF_REINET: Suggestion[] = [
  {
    latitude: -32.2523,
    longitude: 24.54,
    name: 'Graaff-Reinet',
    precision: 'town',
    province: EASTERN_CAPE,
    town: 'Graaff-Reinet',
  },
  {
    latitude: -32.24,
    longitude: 24.55,
    name: 'Graaff-Reinet Heights',
    precision: 'suburb',
    province: EASTERN_CAPE,
    town: 'Graaff-Reinet',
  },
  {
    latitude: -32.3,
    longitude: 24.05,
    name: 'Graaff-Reinet Road',
    precision: 'street',
    province: EASTERN_CAPE,
    town: 'Aberdeen',
  },
];

const EXAMPLE_FARM: Suggestion[] = [
  {
    latitude: -32.1,
    longitude: 24.3,
    name: 'Example Farm',
    precision: 'farm',
    province: EASTERN_CAPE,
  },
];

const ANSWERS = new Map<string, Suggestion[]>([
  ['example farm', EXAMPLE_FARM],
  ['graaff-reinet', GRAAFF_REINET],
]);

/**
 * A fixed AddressLookup for tests and the e2e servers, so none calls Photon. It matches the
 * trimmed address with no regard to case. Any other text gives an empty list.
 */
export const fakeLookup = (): AddressLookup => ({
  find: async address =>
    ok(structuredClone(ANSWERS.get(address.trim().toLowerCase()) ?? [])),
});
