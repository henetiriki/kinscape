import { z } from 'zod';

import type { PersonPins } from '@ks/lib/domain/pins/types.ts';

import { answerOf, guarded } from '@ks/app/data/tree-route';
import { parsePersonId } from '@ks/lib/domain/ids/ids.mts';
import { personSummary } from '@ks/lib/domain/persons/dates.mts';
import { listedPins } from '@ks/lib/domain/pins/listed-pins.mts';
import { ok } from '@ks/lib/domain/result/result.mts';
import { treeAction } from '@ks/server/action.mts';
import { currentSession } from '@ks/server/auth/current.mts';
import { appData } from '@ks/server/boundaries/app-data';

/**
 * The Person and their Pins in the Viewer's Tree, in order, each with its chain (EXP-05, PIN-05), and
 * their Unmapped pins (PIN-10). An id
 * that is no UUID, a missing Person and a Person of another Tree all read as none. The Places come
 * one by one, for the distinct Places of this Person, so the read does not grow with the Tree.
 */
const readPersonPins = treeAction(z.string(), async (tree, text) => {
  const id = parsePersonId(text);
  const person = id && (await tree.persons.get(id));

  if (!id || !person) return ok(undefined);

  const pins = await tree.pins.listOf(id);
  const places = (
    await Promise.all(
      // A Pin with no Place has none to join. A Pin that takes the Place of another Pin of this Person
      // joins the Place of that Pin, which is in this set (PIN-10).
      [
        ...new Set(pins.flatMap(({ placeId }) => (placeId ? [placeId] : []))),
      ].map(async placeId => {
        const [place, names] = await Promise.all([
          tree.places.get(placeId),
          tree.places.getNames(placeId),
        ]);

        return place && names ? [{ ...place, names: names.names }] : [];
      })
    )
  ).flat();

  const answer: PersonPins = {
    person: personSummary(person),
    ...listedPins(pins, places, appData()),
  };

  return ok(answer);
});

/** A request with no session gets 401 and no body. An unknown Person gets 404 and no body. */
export const GET = (
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) =>
  guarded('Person pins route', async () =>
    (await currentSession()) === undefined
      ? new Response(null, { status: 401 })
      : answerOf(await readPersonPins((await params).id))
  );
