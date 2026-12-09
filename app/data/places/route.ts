import { z } from 'zod';

import { answerOf, guarded } from '@ks/app/data/tree-route';
import { namedPlaces } from '@ks/lib/domain/places/names.mts';
import { ok } from '@ks/lib/domain/result/result.mts';
import { treeAction } from '@ks/server/action.mts';
import { currentSession } from '@ks/server/auth/current.mts';

/** The Places of the Viewer's Tree that have a name, each with its names (EXP-04). */
const namedPlacesOfTree = treeAction(z.undefined(), async tree => {
  const [places, names] = await Promise.all([
    tree.places.list(),
    tree.places.listNames(),
  ]);

  return ok(namedPlaces(places, names));
});

/** A request with no session gets 401 and no body. The Tree comes from the cookie, never from the request. */
export const GET = () =>
  guarded('Places route', async () =>
    (await currentSession()) === undefined
      ? new Response(null, { status: 401 })
      : answerOf(await namedPlacesOfTree(undefined))
  );
