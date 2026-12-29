import type { PlaceName } from '@ks/lib/domain/places/types.ts';

import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

const PLACE = '01900000-0000-7000-a000-0000000000c1';

/** Place names from the text of their dates, as a form sends them. */
export const namesOf = (
  ...names: { from?: string; name: string; to?: string }[]
): PlaceName[] => placeNamesInputSchema.parse({ names, placeId: PLACE }).names;
