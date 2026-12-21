import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { ClosePoint } from '#ks/lib/domain/map/types.ts';
import type { PinGroups, ShownPin } from '#ks/lib/domain/pins/types.ts';

import { closeGroups, splitZoom } from '#ks/lib/domain/map/close.mts';
import { MAX_ZOOM, ZOOM_TOLERANCE } from '#ks/lib/domain/map/view.mts';
import { isCurrentOn } from '#ks/lib/domain/validity/validity.mts';

/** The key of a Place: its position, as the Pins at it share it (#863 D1). */
export const placeKey = ({
  latitude,
  longitude,
}: Pick<ShownPin, 'latitude' | 'longitude'>) => `${longitude},${latitude}`;

/** Pins share a Place when their positions are equal (#863 D1). The groups keep the order of the Pins. */
export const groupByPlace = (pins: ShownPin[]): ShownPin[][] => {
  const groups = new Map<string, ShownPin[]>();

  for (const pin of pins) {
    const key = placeKey(pin);
    const group = groups.get(key);

    if (group) {
      group.push(pin);
    } else {
      groups.set(key, [pin]);
    }
  }

  return [...groups.values()];
};

/** Pins in time order: by span start, then by id (#863 plan D5, #1391 D4). */
const byStart = (a: ShownPin, b: ShownPin) =>
  a.span.validFrom - b.span.validFrom || a.id.localeCompare(b.id);

/** The Places that show a Pin on `day`: the Pins of each by its key, and its point to group. */
const shownPlaces = (places: ShownPin[][], day: Day) => {
  const shown = new Map<string, ShownPin[]>();
  const points: ClosePoint[] = [];

  for (const place of places) {
    const current = place.filter(pin => isCurrentOn(pin.shown, day));

    if (current.length === 0) continue;

    const key = placeKey(current[0]);

    shown.set(key, current);
    points.push({
      count: current.length,
      key,
      position: [current[0].longitude, current[0].latitude],
    });
  }

  return { points, shown };
};

/**
 * What the map draws on `day` at `zoom` (EXP-08): the Places whose Pins show close together join one
 * group. A Place that shows one Pin and no other Place is near is single, and the map draws its
 * Pin. A group of several Places zooms in on a press: `zoomTo` gives the zoom of its first split,
 * or the closest zoom if it never splits. Only a press calls it, because it groups the Places again
 * at each step. A group of one Place, or one at the closest zoom, has no `zoomTo`: its Pins fan out
 * (PIN-06). A grid finds the near Places, so no loop is pairwise (NFR-01).
 */
export const pinGroups = (
  places: ShownPin[][],
  day: Day,
  zoom: number
): PinGroups => {
  const { points, shown } = shownPlaces(places, day);
  const byKey = new Map(points.map(point => [point.key, point]));
  const canZoom = zoom < MAX_ZOOM - ZOOM_TOLERANCE;
  const result: PinGroups = { groups: [], single: [] };

  for (const { count, keys, middle } of closeGroups(points, zoom)) {
    const [first] = keys;

    if (count === 1) {
      result.single.push(first);

      continue;
    }

    const own = keys.length === 1 ? byKey.get(first)!.position : middle;

    result.groups.push({
      key: first,
      middle: own,
      pins: keys.flatMap(key => shown.get(key)!).toSorted(byStart),
      places: keys,
      ...(keys.length > 1 &&
        canZoom && {
          zoomTo: () =>
            splitZoom(
              keys.map(key => byKey.get(key)!),
              zoom
            ),
        }),
    });
  }

  return result;
};
