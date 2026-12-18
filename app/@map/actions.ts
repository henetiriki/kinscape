'use server';

import { z } from 'zod';

import type {
  Pin,
  PinFieldErrors,
  SavedPin,
} from '@ks/lib/domain/pins/types.ts';
import type { Result } from '@ks/lib/domain/result/types.ts';
import type { TreeRepository } from '@ks/server/trees/types.ts';

import { chainOf } from '@ks/lib/domain/pins/chain.mts';
import { checkPin, checkPinUpdate } from '@ks/lib/domain/pins/form.mts';
import { mapPins } from '@ks/lib/domain/pins/map-pins.mts';
import { MAX_ADDRESS } from '@ks/lib/domain/pins/schemas.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';
import { err, ok } from '@ks/lib/domain/result/result.mts';
import { requiredText, textField } from '@ks/lib/domain/text/schemas.mts';
import { treeAction } from '@ks/server/action.mts';
import { appData } from '@ks/server/boundaries/app-data';

const lookupSchema = z.strictObject({
  address: requiredText(textField(MAX_ADDRESS)),
});

type SaveError = 'conflict' | 'invalid' | 'not-found' | PinFieldErrors;

/**
 * The saved Pin as the map holds it. It reads the Person and the Place by id. It builds the entry
 * with `spanOf` and `mapPins`, as `/data/pins` does, so the answer and the list are equal. A
 * missing Person or Place gives `not-found`.
 */
const mapPinOf = async (
  tree: TreeRepository,
  pin: Pin
): Promise<Result<SavedPin, 'not-found'>> => {
  const [person, place] = await Promise.all([
    tree.persons.get(pin.personId),
    pin.placeId === undefined ? undefined : tree.places.get(pin.placeId),
  ]);

  if (person === undefined) {
    return err('not-found');
  }

  // A Pin with no Place has no `MapPin` and no chain (PIN-10).
  if (pin.placeId === undefined) {
    return ok({ chain: [] });
  }

  if (place === undefined) {
    return err('not-found');
  }

  const span = spanOf(pin.date, person);
  const [mapped] = mapPins([{ ...pin, span }], [place]);

  return ok({ chain: chainOf(pin, span, place, appData()), pin: mapped });
};

/**
 * Saves a new Pin from the form (PIN-01, PIN-02). The raw input reaches `checkPin`, which gives an
 * error for each bad field. A new point saves its Place and the Pin together, or neither. A Person
 * or a Place in another Account's Tree gives `not-found`, as a missing one does. A repeat of the
 * same ids returns the Pin saved first. The answer is the `MapPin` of the saved Pin and its chain.
 */
export const createPinAction = treeAction(
  z.unknown(),
  async (tree, raw): Promise<Result<SavedPin, SaveError>> => {
    const checked = checkPin(raw);

    if (!checked.ok) {
      return checked;
    }

    const { name, pin, place } = checked.value;
    const saved = await (place === undefined
      ? tree.pins.create(pin, name)
      : tree.pins.createAt(pin, place, name));

    return saved.ok ? mapPinOf(tree, saved.value) : saved;
  }
);

/**
 * Looks up an address (PIN-01). `treeAction` checks the session before it parses the input. A
 * signed-out call gives `not-found`, and an empty or too long address gives `invalid`. Neither
 * calls the adapter. The answer is up to 5 suggestions or `unavailable`. It holds no Tree data.
 */
export const lookUpAddressAction = treeAction(
  lookupSchema,
  (_tree, { address }, { lookup }) => lookup.find(address)
);

/**
 * Replaces the names of a Place (EXP-04). `placeNamesInputSchema` checks the input, and the dates
 * are text. `version` is the Place `version` that the client read. An old one gives `conflict`. A
 * Place of another Tree gives `not-found`, as a missing one does. The answer is the Place with its
 * new `version`.
 */
export const savePlaceNamesAction = treeAction(
  z.strictObject({
    input: placeNamesInputSchema,
    version: z.number().int().min(1),
  }),
  (tree, { input, version }) => tree.places.saveNames(input, version)
);

/**
 * Updates a Pin from the form (PIN-02, PIN-04). The raw input reaches `checkPinUpdate`. "Place
 * stays" keeps the saved Place and its precision. A new point saves its Place and the update
 * together, or neither. An existing Place moves the Pin to that Place. "None" removes the Place of
 * the Pin, and the Place stays (PIN-10). "Stays" with a name on a Pin with no Place gives `invalid`.
 * A Person, Place or Pin in another Account's Tree gives `not-found`, as a missing one does. A stale `version` gives `conflict`, so a repeat of a saved update saves no second Place.
 * The answer is the `MapPin` of the saved Pin and its chain.
 */
export const updatePinAction = treeAction(
  z.unknown(),
  async (tree, raw): Promise<Result<SavedPin, SaveError>> => {
    const checked = checkPinUpdate(raw);

    if (!checked.ok) {
      return checked;
    }

    const { name, none, pin, place, placeId, version } = checked.value;
    let saved: Result<Pin, SaveError>;

    if (none) {
      // The Place stays in the Tree; only the Pin lets it go (PIN-10).
      saved = await tree.pins.update(pin, version);
    } else if (place !== undefined) {
      saved = await tree.pins.updateAt(
        { ...pin, placeId: place.id },
        place,
        version,
        name
      );
    } else if (placeId !== undefined) {
      saved = await tree.pins.update({ ...pin, placeId }, version, name);
    } else {
      // "Stays" names the Place that the stored Pin holds.
      const current = await tree.pins.get(pin.id);

      if (current === undefined) {
        saved = err('not-found');
      } else if (current.placeId === undefined) {
        // A Place name needs a Place, and the stored Pin has none.
        saved =
          name === undefined
            ? await tree.pins.update(pin, version)
            : err('invalid');
      } else {
        saved = await tree.pins.update(
          { ...pin, placeId: current.placeId },
          version,
          name
        );
      }
    }

    return saved.ok ? mapPinOf(tree, saved.value) : saved;
  }
);
