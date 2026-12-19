import { z } from 'zod';

import { answerOf, guarded } from '@ks/app/data/tree-route';
import { parsePinId } from '@ks/lib/domain/ids/ids.mts';
import { pinDetails } from '@ks/lib/domain/pins/pin-details.mts';
import { ok } from '@ks/lib/domain/result/result.mts';
import { treeAction } from '@ks/server/action.mts';
import { currentSession } from '@ks/server/auth/current.mts';
import { appData } from '@ks/server/boundaries/app-data';

/**
 * The details of a Pin in the Viewer's Tree (PIN-02). An id that is no UUID, a missing Pin, a missing
 * Person, a missing Place and a Pin of another Tree all read as none.
 */
const readDetails = treeAction(z.string(), async (tree, text) => {
  const id = parsePinId(text);
  const pin = id && (await tree.pins.get(id));
  const person = pin && (await tree.persons.get(pin.personId));
  // A Pin with no Place reads as none until GEO.9 (PIN-10).
  const placeId = pin?.placeId;
  const place = placeId && (await tree.places.get(placeId));
  // The names and the `version` of one read, so the dialog saves with the `version` of the names it shows.
  const names = placeId && (await tree.places.getNames(placeId));

  return ok(
    pin && person && place && names
      ? pinDetails(pin, person, place, names, appData())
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
