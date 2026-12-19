import { z } from 'zod';

import type { Pin } from '@ks/lib/domain/pins/types.ts';
import type { TreeRepository } from '@ks/server/trees/types.ts';

import { answerOf, guarded } from '@ks/app/data/tree-route';
import { parsePinId } from '@ks/lib/domain/ids/ids.mts';
import { inferredOf, pinEditFields } from '@ks/lib/domain/pins/pin-edit.mts';
import { nameOn } from '@ks/lib/domain/places/name-on.mts';
import { ok } from '@ks/lib/domain/result/result.mts';
import { treeAction } from '@ks/server/action.mts';
import { currentSession } from '@ks/server/auth/current.mts';

/**
 * The Pin that gives the Place of a Pin with no Place, and the name of that Place on the first
 * order day of the Pin (PIN-10, GEO.8 D8). The read covers the Pins of one Person, not of the Tree.
 * An Unmapped pin has none, and so has a Pin whose giving Place has no names row. A Place with no
 * name on that day gives no name.
 */
const giverOf = async (tree: TreeRepository, pin: Pin) => {
  const found = inferredOf(await tree.pins.listOf(pin.personId), pin.id);

  if (!found) return undefined;

  // The giving Pin has a Place.
  const place = await tree.places.getNames(found.giver.placeId!);

  if (!place) return undefined;

  const onDay =
    place.names.length > 0 ? nameOn(place.names, found.day) : undefined;

  return {
    giver: found.giver,
    ...(onDay?.valid ? { placeName: onDay.name } : {}),
  };
};

/**
 * The fields of a Pin for the edit form (PIN-02). An id that is no UUID, a missing Pin, a missing
 * Place and a Pin of another Tree all read as none. A Pin with no Place gives its fields with no
 * point.
 */
const readFields = treeAction(z.string(), async (tree, text) => {
  const id = parsePinId(text);
  const pin = id && (await tree.pins.get(id));
  const placeId = pin ? pin.placeId : undefined;
  const place = placeId ? await tree.places.get(placeId) : undefined;
  const inferred =
    pin && placeId === undefined ? await giverOf(tree, pin) : undefined;

  // A Pin with no Place gives fields with no point (PIN-10). A Pin whose Place is missing reads as none.
  return ok(
    pin && (placeId === undefined || place)
      ? pinEditFields(pin, place, inferred)
      : undefined
  );
});

/** A request with no session gets 401 and no body. An unknown Pin gets 404 and no body. */
export const GET = (
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) =>
  guarded('Pin edit route', async () =>
    (await currentSession()) === undefined
      ? new Response(null, { status: 401 })
      : answerOf(await readFields((await params).id))
  );
