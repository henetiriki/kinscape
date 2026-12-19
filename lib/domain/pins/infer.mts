import type { PersonId } from '#ks/lib/domain/ids/types.ts';
import type {
  InferredPins,
  Pin,
  PlacedPin,
  SpannedPin,
  TreePins,
  UnmappedPin,
} from '#ks/lib/domain/pins/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';

import { mapPins, unmappedPin } from '#ks/lib/domain/pins/map-pins.mts';
import { byOrderDays } from '#ks/lib/domain/pins/order.mts';

type Entry = { pin: SpannedPin; view: UnmappedPin };

/**
 * The order of one Person's Pins for the inference: the order days, then a Pin with a Place before a
 * Pin with no Place (D1), then the id (EXP-05).
 */
const inOrder = (a: Entry, b: Entry): number =>
  byOrderDays(a.view, b.view) ||
  Number(a.pin.placeId === undefined) - Number(b.pin.placeId === undefined) ||
  a.pin.id.localeCompare(b.pin.id);

/** The Pins of each Person, as entries that hold the order fields once. */
const entriesByPerson = (pins: SpannedPin[]): Map<PersonId, Entry[]> => {
  const groups = new Map<PersonId, Entry[]>();

  for (const pin of pins) {
    const entry = { pin, view: unmappedPin(pin) };
    const group = groups.get(pin.personId);

    if (group === undefined) groups.set(pin.personId, [entry]);
    else group.push(entry);
  }

  return groups;
};

/**
 * The Pin that gives its Place to each Pin with no Place of one Person (PIN-10). In date order, the
 * giver is the last Pin before it with its own Place. A Pin before the first such Pin takes that
 * first one. A Person with no Pin with a Place gives none. A Pin that has an inferred Place never
 * gives it, as only a Pin with its own Place becomes the giver.
 */
const giversOf = (entries: Entry[]): Map<Pin['id'], SpannedPin> => {
  const sorted = entries.toSorted(inOrder);
  const givers = new Map<Pin['id'], SpannedPin>();
  let giver = sorted.find(({ pin }) => pin.placeId !== undefined)?.pin;

  for (const { pin } of sorted) {
    if (pin.placeId !== undefined) giver = pin;
    else if (giver !== undefined) givers.set(pin.id, giver);
  }

  return givers;
};

/**
 * The Place of each Pin: its own, or the Place of the Pin that gives it (PIN-10). The function sorts
 * the Pins of each Person once, so the cost is one sort of each group with no pairwise loop. The function keeps the
 * order of its input. A Pin with no giver is in `unmapped`.
 */
export const inferPlaces = (pins: SpannedPin[]): InferredPins => {
  const givers = new Map<Pin['id'], SpannedPin>();

  for (const entries of entriesByPerson(pins).values()) {
    for (const [id, giver] of giversOf(entries)) givers.set(id, giver);
  }

  const placed: PlacedPin[] = [];
  const unmapped: SpannedPin[] = [];

  for (const pin of pins) {
    const giver = givers.get(pin.id);

    if (pin.placeId !== undefined) placed.push(pin);
    else if (giver === undefined) unmapped.push(pin);
    else
      placed.push({ ...pin, inferredFrom: giver.id, placeId: giver.placeId });
  }

  return { placed, unmapped };
};

/**
 * The Pins of the Tree for the map: each Pin with a Place, own or inferred, as a `MapPin`, and each
 * Pin with none as an Unmapped pin (PIN-10). A Pin whose Place is not in `places` has no position,
 * so `mapPins` omits it.
 */
export const treePins = (pins: SpannedPin[], places: Place[]): TreePins => {
  const { placed, unmapped } = inferPlaces(pins);

  return { pins: mapPins(placed, places), unmapped: unmapped.map(unmappedPin) };
};
