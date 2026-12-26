import { z } from 'zod';

import type { Pin } from '@ks/lib/domain/pins/types.ts';
import type { TreeRepository } from '@ks/server/trees/types.ts';

import { answerOf, guarded } from '@ks/app/data/tree-route';
import { parsePinId } from '@ks/lib/domain/ids/ids.mts';
import { inferPlaces } from '@ks/lib/domain/pins/infer.mts';
import { pinDetails } from '@ks/lib/domain/pins/pin-details.mts';
import { ok } from '@ks/lib/domain/result/result.mts';
import { treeAction } from '@ks/server/action.mts';
import { currentSession } from '@ks/server/auth/current.mts';
import { appData } from '@ks/server/boundaries/app-data';

/**
 * The Place of a Pin: its own, or the inferred one (PIN-10). The inference reads the Pins of the
 * Person of the Pin only, not of the Tree. An Unmapped pin has none.
 */
const placeIdOf = async (
  tree: TreeRepository,
  pin: Pin
): Promise<Pin['placeId']> =>
  pin.placeId ??
  inferPlaces(await tree.pins.listOf(pin.personId)).placed.find(
    ({ id }) => id === pin.id
  )?.placeId;

/**
 * The Place of a Pin with its names, or none. The names and the `version` come from one read, so the
 * dialog saves with the `version` of the names it shows. The two reads need only the id, so they run
 * together: each read is a round trip to the database.
 */
const placeWithNames = async (tree: TreeRepository, pin: Pin) => {
  const placeId = await placeIdOf(tree, pin);

  if (placeId === undefined) {
    return undefined;
  }

  const [place, names] = await Promise.all([
    tree.places.get(placeId),
    tree.places.getNames(placeId),
  ]);

  return place && names ? { names, place } : undefined;
};

/**
 * The details of a Pin in the Viewer's Tree (PIN-02). An id that is no UUID, a missing Pin, a missing
 * Person, a missing Place, an Unmapped pin and a Pin of another Tree all read as none. The Person and
 * the Place do not depend on each other, so they load together.
 */
const readDetails = treeAction(z.string(), async (tree, text) => {
  const id = parsePinId(text);
  const pin = id && (await tree.pins.get(id));

  if (!pin) {
    return ok(undefined);
  }

  const [person, placed] = await Promise.all([
    tree.persons.get(pin.personId),
    placeWithNames(tree, pin),
  ]);

  return ok(
    person && placed
      ? pinDetails(pin, person, placed.place, placed.names, appData())
      : undefined
  );
});

/** A request with no session gets 401 and no body. An unknown Pin gets 404 and no body. */
export const GET = (
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) =>
  guarded('Pin details route', async () =>
    (await currentSession()) === undefined
      ? new Response(null, { status: 401 })
      : answerOf(await readDetails((await params).id))
  );
