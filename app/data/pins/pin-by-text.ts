import type { Pin } from '@ks/lib/domain/pins/types.ts';
import type { TreeRepository } from '@ks/server/trees/types.ts';

import { parsePinId } from '@ks/lib/domain/ids/ids.mts';

/** The Pin with the id `text`. An id that is no UUID, a missing Pin and a Pin of another Tree give none. */
export const pinByText = async (
  tree: TreeRepository,
  text: string
): Promise<Pin | undefined> => {
  const id = parsePinId(text);

  return id && tree.pins.get(id);
};
