import { area } from '@turf/area';
import { featureCollection, multiPolygon } from '@turf/helpers';
import { intersect } from '@turf/intersect';
import { expect, it } from 'vitest';

import type {
  AreaRow,
  ListRow,
  PlacedListRow,
  Point,
  Position,
  Row,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';
import type { Pin } from '@ks/lib/domain/pins/types.ts';

import { asDay, fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  politiesAt,
  politiesOver,
} from '@ks/lib/domain/boundaries/polities-at.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  borderDates,
  boundaryCoverage,
  nearestBorders,
} from '@ks/lib/domain/map/coverage.mts';
import { chainOn } from '@ks/lib/domain/pins/chain.mts';
import { current, isCurrentOn } from '@ks/lib/domain/validity/validity.mts';
import { readConfigs } from '@ks/scripts/map-shapes.mts';
import { OVERLAP_TOLERANCE_M2 } from '@ks/scripts/validate-boundaries.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

export const DATA = loadAppData();

/** The date of a Pin for `chainOf`, from the arguments of `fuzzyDateOf`. */
export const pinDateOf = (
  ...args: Parameters<typeof fuzzyDateOf>
): Pin['date'] => fuzzyDateOf(...args) as unknown as Pin['date'];

/** The shapes of the Polities in `ids`, in date order. */
export const shapesOfAny = (ids: readonly string[]) =>
  DATA.boundaries
    .filter(({ polity }) => ids.includes(polity))
    .toSorted((a, b) => a.validFrom - b.validFrom);

/** The shapes of the Polities in `ids`, in date order, and in name order on one day. */
export const sortedShapesOf = (ids: readonly string[]) =>
  shapesOfAny(ids).toSorted(
    (a, b) => a.validFrom - b.validFrom || a.polity.localeCompare(b.polity)
  );

/** The name and type of each row of the popup at a place on a date, areas too. */
export const noticeNames = (point: Point, date: string) =>
  chainOn(point, toDay(date), DATA).map(({ name, type }) => [name, type]);

/** The name of each row of the popup at a place on a date, areas too. */
export const noticeNamesOnly = (point: Point, date: string) =>
  noticeNames(point, date).map(([name]) => name);

/** The name and type of each popup row at a place on a date, with no area. */
export const popupRowsAt = (point: Point, date: string) =>
  noticeNames(point, date).filter(([, type]) => type !== 'Approximate area');

/** The names of the popup rows at a place on a date, with no area. */
export const popupNamesAt = (point: Point, date: string) =>
  popupRowsAt(point, date).map(([name]) => name);

/** The shapes of a Polity, in date order. */
export const shapesOf = (polity: string) => shapesOfAny([polity]);

type Shape = ReturnType<typeof shapesOf>[number];

/** The day before a date. */
export const dayBefore = (date: string) => fromDay(asDay(toDay(date) - 1));

/** The shape that a Polity has on a date. */
export const shapeOn = (polity: string, date: string) =>
  shapesOf(polity).find(shape => isCurrentOn(shape, toDay(date)));

/** The shape that a Polity must have on a date: the test fails on a missing shape when it reads the geometry. */
export const heldShapeOn = (polity: string, date: string): Shape =>
  shapeOn(polity, date)!;

const SQUARE_METRES_PER_KM2 = 1_000_000;

export const areaOf = (shape: Pick<Shape, 'geometry'>) =>
  area(multiPolygon(shape.geometry.coordinates)) / SQUARE_METRES_PER_KM2;

/** The area in km² of the shape that a Polity has on a date. */
export const areaOn = (polity: string, date: string) =>
  areaOf(heldShapeOn(polity, date));

/** The area in km² of `shape` that lies in none of `others`. The shapes of `others` must not overlap each other. */
export const areaOutside = (shape: Shape, others: readonly Shape[]) =>
  others.reduce((rest, other) => {
    const common = intersect(
      featureCollection([
        multiPolygon(shape.geometry.coordinates),
        multiPolygon(other.geometry.coordinates),
      ])
    );

    return rest - (common === null ? 0 : area(common) / SQUARE_METRES_PER_KM2);
  }, areaOf(shape));

/** Check that `shape` lies inside `others`, up to the overlap that `validate:boundaries` allows. */
export const expectInside = (shape: Shape, others: readonly Shape[]) => {
  expect(areaOutside(shape, others)).toBeLessThanOrEqual(
    OVERLAP_TOLERANCE_M2 / SQUARE_METRES_PER_KM2
  );
};

/** The shapes in the configs of the Polities in `ids`, in date order. */
export const configShapesOf = (ids: readonly string[]) =>
  readConfigs('.')
    .filter(({ polity }) => ids.includes(polity))
    .flatMap(({ shapes }) => shapes)
    .toSorted((a, b) => a.from.localeCompare(b.from));

/** The shapes of the Polities in `ids` that start before a day, in the order of `sortedShapesOf`. */
export const shapesBefore = (ids: readonly string[], date: string) =>
  sortedShapesOf(ids).filter(({ validFrom }) => validFrom < toDay(date));

/** The config shapes of the Polities in `ids` that start before a day, in date order. */
export const configShapesBefore = (ids: readonly string[], date: string) =>
  configShapesOf(ids).filter(({ from }) => from < date);

/** The source and the precision of each config shape, and whether its note names a page as `page` matches it. */
export const citationsOf = (
  configs: ReturnType<typeof configShapesOf>,
  page: RegExp
) =>
  configs.map(({ note, precision, source }) => ({
    page: page.test(note),
    precision,
    source,
  }));

/** Whether the note of each config shape names a volume and a page of Hertslet or Theal. */
export const pagesCited = (configs: ReturnType<typeof configShapesOf>) =>
  configs.map(({ note }) =>
    /\b(?:Hertslet|Theal)[^.]*, vol\. \d, pp?\. \d/.test(note)
  );

/** The note of the shape of a Polity that starts on `from`. */
export const noteOf = (polity: string, from: string) =>
  configShapesOf([polity]).find(shape => shape.from === from)!.note;

/** The config shape of a Polity that starts on `from`. */
export const configOf = (polity: string, from: string) =>
  configShapesOf([polity]).find(shape => shape.from === from)!;

/** The rows of the Polities in `ids` at a place on a date. The other Polities and the areas are not in it. */
export const rowsOfAt = (ids: readonly string[], point: Point, date: string) =>
  politiesAt(point, toDay(date), DATA).filter(({ polity }) =>
    ids.includes(polity)
  );

/** The names of the Polities in `ids` at a place on a date. */
export const namesAt = (ids: readonly string[], point: Point, date: string) =>
  rowsOfAt(ids, point, date).map(({ name }) => name);

/** Whether a Polity holds a place on a date. */
export const holds = (polity: string, point: Point, date: string) =>
  rowsOfAt([polity], point, date).length > 0;

/** Check that a shape of `shapes` starts on `date`, and that `polity` holds `inside` and not `outside` on that day. */
export const expectShapeStart = (
  shapes: ReturnType<typeof shapesOfAny>,
  [date, polity, inside, outside]: [string, string, Point, Point]
) => {
  expect(shapes.map(({ validFrom }) => fromDay(validFrom))).toContain(date);
  expect(holds(polity, inside, date)).toBe(true);
  expect(holds(polity, outside, date)).toBe(false);
};

/** Check that no Polity of `ids` holds a place of `points` on `date`, and that no shape of `shapes` lasts past it. */
export const expectNoShapeOn = (
  ids: readonly string[],
  points: Point[],
  shapes: ReturnType<typeof shapesOfAny>,
  date: string
) => {
  for (const polity of ids) {
    for (const point of points) {
      expect(holds(polity, point, date), polity).toBe(false);
    }
  }

  expect(shapes.every(({ validTo }) => validTo! <= toDay(date))).toBe(true);
};

/** Check that each shape of `shapes` has low confidence, and that the Polity and days of each are `spans`, in order. */
export const expectDashedSpans = (
  shapes: ReturnType<typeof shapesOfAny>,
  spans: string[]
) => {
  expect(shapes.map(({ confidence }) => confidence)).toEqual(
    shapes.map(() => 'low')
  );
  expect(
    shapes.map(
      ({ polity, validFrom, validTo }) =>
        `${polity} ${fromDay(validFrom)} to ${validTo === null ? 'the end' : fromDay(validTo)}`
    )
  ).toEqual(spans);
};

export const CAPE_SHAPES = shapesOf('cape-colony');

export const CAPE_TOWN: Position = [-33.9249, 18.4241];
export const FORT_BEAUFORT: Position = [-32.7833, 26.6333];
export const PEDDIE: Position = [-33.195, 27.12];
export const KING_WILLIAMS_TOWN: Position = [-32.8833, 27.4];
export const GRIQUATOWN: Position = [-28.85, 23.25];
export const PHILIPPOLIS: Position = [-30.2, 25.27];

/** A place of `Position` as a Point. */
export const pointOf = ([latitude, longitude]: Position): Point => ({
  latitude,
  longitude,
});

/** A place of either form as a Position. */
export const positionOf = (place: Point | Position): Position =>
  Array.isArray(place) ? place : [place.latitude, place.longitude];

export const at = ([latitude, longitude]: Position, date: string) =>
  politiesAt({ latitude, longitude }, toDay(date), DATA);

export const AREAS = DATA.boundaries.filter(({ level }) => level === 'area');

/** The area version of a Polity that starts on `first`. */
export const areaVersionOf = (polity: string, first: string) =>
  AREAS.find(
    area => area.polity === polity && area.validFrom === toDay(first)
  )!;

/**
 * Check a row of a Spec table. It covers the precision of the config shape and, for the area version,
 * the start kind, low confidence, end day and end kind. `next` is the first day of the next shape, which has no end kind.
 */
export const expectAreaRow = ({
  end,
  first,
  next,
  polity,
  precision,
  startKind,
}: ListRow) => {
  const ends =
    end === undefined ? {} : { endKind: end[1], validTo: toDay(end[0]) };
  const joins =
    next === undefined ? {} : { endKind: null, validTo: toDay(next) };

  expect(configOf(polity, first).precision).toBe(precision);
  expect(areaVersionOf(polity, first)).toMatchObject({
    confidence: 'low',
    startKind,
    ...ends,
    ...joins,
  });
};

/** The note of the last config shape of a Polity. */
export const lastNoteOf = (polity: string) =>
  configShapesOf([polity]).at(-1)!.note!;

/**
 * Register the tests that no shape of the Polities `ids` starts on a day of `days` or has a kind `unknown`.
 * The Polities must hold more than `above` area versions, so the kind check cannot pass on a few rows.
 */
export const itHasNoSeamStartOrUnknownKind = (
  ids: readonly string[],
  days: string[],
  above: number
) => {
  // BND-01
  it.each(days)('starts no shape of the four areas on %s', day => {
    for (const polity of ids) {
      expect(
        configShapesOf([polity]).map(({ from }) => from),
        polity
      ).not.toContain(day);
    }
  });

  // BND-02
  it('gives no shape of the four areas the start kind or the end kind `unknown`', () => {
    const areas = AREAS.filter(({ polity }) => ids.includes(polity));

    expect(areas.length).toBeGreaterThan(above);
    for (const { endKind, polity, startKind, validFrom } of areas) {
      expect(startKind, `${polity} ${validFrom}`).not.toBe('unknown');
      expect(endKind, `${polity} ${validFrom}`).not.toBe('unknown');
    }
  });
};

/** Check that `polity` holds `place` on each day of `on` and on no day of `off`. */
export const expectHoldsByDay = (
  polity: string,
  place: Point,
  on: readonly string[],
  off: readonly string[]
) => {
  for (const day of on) {
    expect(holds(polity, place, day), `${polity} on ${day}`).toBe(true);
  }
  for (const day of off) {
    expect(holds(polity, place, day), `${polity} on ${day}`).toBe(false);
  }
};

/** Check that the note of the shape of `polity` that starts on `from` holds each of `words`. */
export const expectNoteWords = (
  polity: string,
  from: string,
  words: readonly string[]
) => {
  for (const word of words) {
    expect(noteOf(polity, from)).toContain(word);
  }
};

/** The areas that hold a place on a date, by Polity id in order. */
export const areasAt = (place: Position, date: string) =>
  at(place, date)
    .filter(({ type }) => type === 'area')
    .map(({ polity }) => polity)
    .toSorted((a, b) => a.localeCompare(b));

/** The first day of each area of a Polity in `areas`. */
export const startsOf = (areas: typeof AREAS, polity: string) =>
  areas
    .filter(area => area.polity === polity)
    .map(({ validFrom }) => fromDay(validFrom));

/** Check that each area has low confidence, and that `sources` are the sources of the areas, each with a row. */
export const expectLowAndSourced = (areas: typeof AREAS, sources: string[]) => {
  expect(new Set(areas.map(({ confidence }) => confidence))).toEqual(
    new Set(['low'])
  );
  expect(new Set(areas.map(({ source }) => source))).toEqual(new Set(sources));
  expect(DATA.sources.map(({ id }) => id)).toEqual(
    expect.arrayContaining(sources)
  );
};

/** The popup rows at a place on a date. */
export const rowsAt = ([latitude, longitude]: Position, date: string) =>
  chainOn({ latitude, longitude }, toDay(date), DATA);

/** The Polity ids of the `areas` that the map draws on a date, in order. */
export const drawnOf = (areas: typeof AREAS, date: string) =>
  current(areas, toDay(date))
    .map(({ polity }) => polity)
    .toSorted((a, b) => a.localeCompare(b));

/** The data with no African area, for a check of the colonies at a place that an area can hold. */
export const CAPE_DATA = {
  ...DATA,
  boundaries: DATA.boundaries.filter(({ level }) => level !== 'area'),
};

export const capeAt = ([latitude, longitude]: Position, date: string) =>
  politiesAt({ latitude, longitude }, toDay(date), CAPE_DATA);

/** The Polities that hold a place from `from` to `to`, with their parents and the days of each span. */
export const over = (
  [latitude, longitude]: Position,
  from: string,
  to: string,
  data = DATA
) =>
  politiesOver(
    { latitude, longitude },
    { validFrom: toDay(from), validTo: toDay(to) },
    data
  ).map(({ parents, rows, validFrom, validTo }) => ({
    from: fromDay(validFrom),
    parents: parents.map(({ name, type }) => [name, type]),
    rows: rows.map(({ name, type }) => [name, type]),
    to: validTo === null ? null : fromDay(validTo),
  }));

/** The year or the day that the notice of `date` names. */
export const noticeOf = (date: string): string | undefined => {
  const day = toDay(date);
  const nearest = nearestBorders(
    boundaryCoverage(DATA),
    day,
    toDay('2026-01-01')
  );

  return nearest === undefined ? undefined : borderDates(day, nearest).nearest;
};

/** Check that `polity` holds each `inside` place and no `outside` place on `from`. */
export const expectRowHolds = ([
  polity,
  from,
  ,
  ,
  inside,
  outside,
]: AreaRow) => {
  for (const place of inside) {
    expect(holds(polity, place, from), `${place.latitude}`).toBe(true);
  }
  for (const place of outside) {
    expect(holds(polity, place, from), `${place.latitude}`).toBe(false);
  }
};

/** Check that `polity` holds `place` on `on` and not on `off`. */
export const expectHoldsOnNotOff = (
  polity: string,
  place: Point,
  on: string,
  off: string
) => {
  expect(holds(polity, place, on)).toBe(true);
  expect(holds(polity, place, off)).toBe(false);
};

/** Register the four checks of the rows of a List Spec table: the data of each row, a place on the first day and not the day before, a move of the shape before, and the end day. Call it inside a `describe`. */
export const testListRows = (rows: readonly PlacedListRow[]) => {
  const changed = rows.filter(
    ({ changedStart, place }) => changedStart && place !== undefined
  );
  // A changed start with no test place: the shape before must end on the first day.
  const moved = rows.filter(
    ({ changedStart, place }) => changedStart && place === undefined
  );
  const ended = rows.filter(({ end }) => end !== undefined);

  // BND-01
  it.each(rows)(
    'gives $polity on $first the kinds and the last day of the Spec, and low confidence',
    row => {
      expectAreaRow(row);
    }
  );

  // BND-01
  it.each(changed)(
    'draws the $polity area on $first and not the day before',
    ({ first, place, polity }) => {
      expectHoldsOnNotOff(polity, pointOf(place!), first, dayBefore(first));
    }
  );

  // BND-01
  it.each(moved)(
    'ends each $polity shape of the day before $first on $first',
    ({ first, polity }) => {
      const before = toDay(dayBefore(first));
      const held = AREAS.filter(
        ({ polity: id, validFrom, validTo }) =>
          id === polity && validFrom <= before && (validTo ?? Infinity) > before
      );

      // A Polity whose first area starts on `first` holds no shape before.
      expect(held.map(({ validTo }) => validTo)).toEqual(
        held.map(() => toDay(first))
      );
    }
  );

  // BND-01
  it.each(ended)(
    'draws the $polity area the day before its end and not on it',
    ({ end, place, polity }) => {
      expectHoldsOnNotOff(polity, pointOf(place!), dayBefore(end![0]), end![0]);
    }
  );
};

/** Check that the map draws `polity` on the first day that `rows` gives it, and not on the day before. */
export const expectDrawnFromFirstDay = (
  polity: string,
  rows: AreaRow[],
  drawn: (date: string) => string[]
) => {
  const first = rows
    .filter(([id]) => id === polity)
    .map(([, from]) => from)
    .toSorted()[0];
  const before = dayBefore(first);

  expect([before, first].map(day => drawn(day).includes(polity))).toEqual([
    false,
    true,
  ]);
};

/** Check that the config shape of each row has its confidence (the seventh cell of the row, else `confidenceOf`, else `low`), its source and precision, and a note with a page or a sheet. */
export const expectRowsDocumented = (
  rows: readonly (readonly [string, string, string, string, ...unknown[]])[],
  confidenceOf?: (polity: string, from: string) => 'high' | 'low'
) => {
  const configs = readConfigs('.').flatMap(({ polity, shapes }) =>
    shapes.map(shape => ({ ...shape, polity }))
  );

  for (const [polity, from, precision, source, , , confidence] of rows) {
    const shape = configs.find(
      config => config.polity === polity && config.from === from
    )!;

    expect(shape.confidence, `${polity} ${from}`).toBe(
      confidenceOf?.(polity, from) ?? confidence ?? 'low'
    );
    expect(shape.precision, `${polity} ${from}`).toBe(precision);
    expect(shape.source, `${polity} ${from}`).toBe(source);
    expect(shape.note, `${polity} ${from}`).toMatch(
      /\b(vol\. \d, pp?\.|pp?\.|sheets?) \d/
    );
    if (precision !== 'day') {
      expect(shape.note).toContain(`only the ${precision}`);
    }
  }
};

/** Check that the config shapes of the districts start on the days of `rows` and of `moves`, and on no other day. A move is the shape that a district gets on a day when its parent moves a border. A shape outside `range` (first day included, last day excluded) is outside the check. */
export const expectShapeDays = (
  districts: readonly string[],
  rows: readonly Row[],
  moves: readonly (readonly [string, string])[],
  range: readonly [string, string] = ['', '9999-12-31']
) => {
  const key = ([polity, from]: readonly [string, string, ...unknown[]]) =>
    `${polity} ${from}`;

  expect(
    districts
      .flatMap(polity =>
        configShapesOf([polity])
          .filter(({ from }) => from >= range[0] && from < range[1])
          .map(({ from }) => key([polity, from]))
      )
      .toSorted()
  ).toEqual([...rows.map(key), ...moves.map(key)].toSorted());
};

/** The rows of `rows` whose `ownerKey` is `owner`, as `[value, from, to]` with the days as dates. */
const spansOf = (
  rows: readonly Record<string, unknown>[],
  [ownerKey, valueKey]: readonly [string, string],
  owner: string
) =>
  rows
    .filter(row => row[ownerKey] === owner)
    .map(row => [
      row[valueKey],
      fromDay(row.validFrom as Parameters<typeof fromDay>[0]),
      row.validTo === null
        ? null
        : fromDay(row.validTo as Parameters<typeof fromDay>[0]),
    ]);

/** The names, types and parents of a district as `[value, from, to]`. */
export const tablesOf = (polity: string) => ({
  names: spansOf(DATA.names, ['polity', 'name'], polity),
  parents: spansOf(DATA.parents, ['child', 'parent'], polity),
  types: spansOf(DATA.types, ['polity', 'type'], polity),
});

/** Check that two districts have the line ids `ids` in their rings and holes on each day of a span, the days being the first days of their shapes. */
export const expectSharedLine = (
  pair: readonly [string, string],
  [from, to]: readonly [string, string],
  ids: readonly string[]
) => {
  const days = pair
    .flatMap(polity => configShapesOf([polity]).map(shape => shape.from))
    .filter(day => day >= from && day < to);
  const lineIds = (polity: string, day: string) => {
    const shape = configShapesOf([polity]).findLast(
      ({ from: first }) => first <= day
    )!;

    return [
      ...shape.lines,
      ...(shape.holes ?? []).flat(),
      ...(shape.parts ?? []).flat(),
    ].map(id => id.replace(/^-/, ''));
  };

  expect(days).toContain(from);
  for (const day of days) {
    for (const polity of pair) {
      expect(lineIds(polity, day), `${polity} on ${day}`).toEqual(
        expect.arrayContaining([...ids])
      );
    }
  }
};

/** Check that a district holds the same land on 1910-05-30 and 1910-05-31: only its parent changes. */
export const expectSameLand = (polity: string) => {
  const before = heldShapeOn(polity, '1910-05-30');
  const after = heldShapeOn(polity, '1910-05-31');

  expectInside(before, [after]);
  expectInside(after, [before]);
};

/** Check that a district holds a place on one side of a day only: on the day before if `heldBefore`, else on the day. */
export const expectStep = (
  polity: string,
  place: Point,
  day: string,
  heldBefore: boolean
) => {
  expect(holds(polity, place, dayBefore(day))).toBe(heldBefore);
  expect(holds(polity, place, day)).toBe(!heldBefore);
};

/** A test of each district: it holds the same land on 1910-05-30 and 1910-05-31. */
export const itHoldsSameLand = (polities: readonly string[]) => {
  // BND-01
  it.each(polities)(
    'holds the same land on 1910-05-30 and 1910-05-31 in %s',
    polity => {
      expectSameLand(polity);
    }
  );
};

/** The shapes of the Polities in `ids` before 1910-05-31. Each has low confidence and no unknown kind. */
export const lowKnownShapes = (ids: readonly string[]) => {
  const shapes = shapesOfAny(ids).filter(
    ({ validFrom }) => validFrom < toDay('1910-05-31')
  );

  for (const { confidence, endKind, startKind } of shapes) {
    expect(confidence).toBe('low');
    expect([startKind, endKind]).not.toContain('unknown');
  }

  return shapes;
};
