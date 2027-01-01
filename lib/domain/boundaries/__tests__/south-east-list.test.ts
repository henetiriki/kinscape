import { describe, expect, it } from 'vitest';

import type { Position } from '@ks/lib/domain/boundaries/__tests__/types.ts';
import type { Kind as BoundaryKind } from '@ks/lib/domain/boundaries/types.ts';
import type { Precision } from '@ks/lib/domain/map/types.ts';

import {
  AREAS,
  areasAt,
  areaVersionOf,
  configOf,
  dayBefore,
  expectHoldsOnNotOff,
  noteOf,
  PEDDIE,
  pointOf,
  positionOf,
  rowsAt,
  shapesOf,
  startsOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BATHURST,
  NEWCASTLE as NEWCASTLE_POINT,
  PIETERMARITZBURG as PIETERMARITZBURG_POINT,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { AREA_TYPE_TEXT } from '@ks/lib/domain/pins/chain.mts';

type Kind = Exclude<BoundaryKind, 'unknown'>;

type Row = {
  /** Whether the first day is new or changed. */
  changedStart: boolean;
  /** The end day of a shape that ends the area, with its end kind. */
  end?: [string, Kind];
  first: string;
  /** The first day of the next shape, if it starts on the end day of this one. */
  next?: string;
  /** A place that the row adds, or that the shape holds. */
  place?: Position;
  polity: string;
  precision: Precision;
  startKind: Kind;
};

const APPROXIMATE = AREA_TYPE_TEXT;

const BASHEE_UMTATA: Position = [-32.05, 28.9];
const BUFFALO_VALLEY: Position = [-28.0, 30.0];
const COAST_SOUTH_OF_PEDDIE: Position = [-33.35, 27.2];
const DELAGOA_SOUTH_SHORE: Position = [-26.4, 32.6];
const EAST_LONDON: Position = [-33.02, 27.9];
const KABUSI: Position = [-32.55, 27.6];
const AMATOLA_WEST: Position = [-32.72, 26.72];
const GONUBIE_WEST: Position = [-32.95, 27.6];
const RARABE_LAND: Position = [-32.8, 27.0];
const LOWER_KEI: Position = [-32.85, 28.0];
const MEKUATLING: Position = [-29.05, 27.45];
const NEWCASTLE = positionOf(NEWCASTLE_POINT);
const PATO: Position = [-32.965, 27.65];
const PIETERMARITZBURG = positionOf(PIETERMARITZBURG_POINT);
const TUGELA_MOUTH: Position = [-29.2, 31.4];
const WILGE: Position = [-28.2, 29.15];
const XOLO: Position = [-30.85, 30.1];

/** The rows of the two Spec tables of M4.8.9. */
const ROWS: Row[] = [
  {
    changedStart: false,
    first: '1750-01-01',
    polity: 'gcaleka',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1790-01-01',
    next: '1858-02-25',
    polity: 'gcaleka',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1752-01-01',
    polity: 'thembu',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1790-01-01',
    polity: 'thembu',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1838-01-01',
    polity: 'thembu',
    precision: 'year',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1846-08-01',
    polity: 'thembu',
    precision: 'month',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1848-01-01',
    next: '1853-01-01',
    place: BASHEE_UMTATA,
    polity: 'thembu',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1752-01-01',
    polity: 'mpondo',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1838-03-10',
    next: '1865-09-13',
    polity: 'mpondo',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: false,
    first: '1775-01-01',
    polity: 'ngqika',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1846-11-01',
    next: '1853-03-09',
    place: AMATOLA_WEST,
    polity: 'ngqika',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1752-06-01',
    place: PEDDIE,
    polity: 'gqunukhwebe',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1779-01-01',
    polity: 'gqunukhwebe',
    precision: 'year',
    startKind: 'event',
  },
  {
    changedStart: false,
    first: '1808-01-01',
    polity: 'gqunukhwebe',
    precision: 'year',
    startKind: 'event',
  },
  {
    changedStart: false,
    first: '1809-10-01',
    polity: 'gqunukhwebe',
    precision: 'month',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1812-01-14',
    next: '1819-07-31',
    place: PEDDIE,
    polity: 'gqunukhwebe',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1819-07-31',
    polity: 'gqunukhwebe',
    precision: 'day',
    startKind: 'inferred',
  },
  {
    changedStart: true,
    first: '1829-02-01',
    polity: 'gqunukhwebe',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1847-12-24',
    place: PATO,
    polity: 'gqunukhwebe',
    precision: 'day',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1848-01-01',
    next: '1853-01-01',
    polity: 'gqunukhwebe',
    precision: 'month',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1812-01-14',
    place: PEDDIE,
    polity: 'ndlambe',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1819-07-31',
    polity: 'ndlambe',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1822-05-01',
    polity: 'ndlambe',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1846-09-01',
    next: '1858-08-01',
    place: GONUBIE_WEST,
    polity: 'ndlambe',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1824-01-01',
    polity: 'zulu',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1837-01-01',
    next: '1843-10-05',
    place: NEWCASTLE,
    polity: 'zulu',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1824-01-01',
    polity: 'basotho',
    precision: 'year',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1837-01-01',
    place: MEKUATLING,
    polity: 'basotho',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1845-12-01',
    next: '1858-09-29',
    place: [-30.06, 27.8],
    polity: 'basotho',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    end: ['1821-01-01', 'event'],
    first: '1820-01-01',
    place: WILGE,
    polity: 'tlokwa',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1836-01-01',
    polity: 'tlokwa',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1836-01-01',
    place: [-28.05, 28.3],
    polity: 'taung',
    precision: 'year',
    startKind: 'event',
  },
  {
    changedStart: false,
    first: '1837-01-01',
    next: '1853-04-01',
    polity: 'taung',
    precision: 'year',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1820-01-01',
    place: [-27.0, 31.5],
    polity: 'swazi',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1835-01-01',
    place: [-30.85, 29.1],
    polity: 'bhaca',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1820-01-01',
    place: [-31.18, 28.87],
    polity: 'mpondomise',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1820-01-01',
    place: [-30.8, 29.4],
    polity: 'xesibe',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1825-01-01',
    place: [-30.46, 27.77],
    polity: 'phuthi',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    end: ['1821-01-01', 'event'],
    first: '1820-01-01',
    place: BUFFALO_VALLEY,
    polity: 'hlubi',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    end: ['1831-01-01', 'record'],
    first: '1820-01-01',
    place: PIETERMARITZBURG,
    polity: 'bhaca',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    end: ['1824-12-20', 'event'],
    first: '1820-01-01',
    place: PIETERMARITZBURG,
    polity: 'bhele',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    end: ['1824-12-20', 'event'],
    first: '1820-01-01',
    place: PIETERMARITZBURG,
    polity: 'kunene',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    end: ['1824-12-20', 'event'],
    first: '1820-01-01',
    place: [-28.85, 29.6],
    polity: 'zizi',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    end: ['1821-01-01', 'event'],
    first: '1820-01-01',
    place: [-27.7, 30.5],
    polity: 'ngwane',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    end: ['1689-01-01', 'record'],
    first: '1652-04-06',
    place: TUGELA_MOUTH,
    polity: 'mbo',
    precision: 'day',
    startKind: 'inferred',
  },
  {
    changedStart: true,
    end: ['1688-03-01', 'record'],
    first: '1687-01-01',
    place: EAST_LONDON,
    polity: 'magama',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    end: ['1866-01-01', 'event'],
    first: '1847-01-01',
    place: XOLO,
    polity: 'xolo',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    end: ['1875-07-24', 'record'],
    first: '1721-01-01',
    place: DELAGOA_SOUTH_SHORE,
    polity: 'tembe',
    precision: 'year',
    startKind: 'record',
  },
];

/** The ten areas that one survey of Theal dates to 1820-01-01. */
const SHARED_DAY = ROWS.filter(({ first }) => first === '1820-01-01');

const CHANGED_STARTS = ROWS.filter(
  ({ changedStart, place }) => changedStart && place !== undefined
);

/** The changed starts with no test place: the shape before must end on the first day. */
const MOVED_STARTS = ROWS.filter(
  ({ changedStart, place }) => changedStart && place === undefined
);

const ENDS = ROWS.filter(({ end }) => end !== undefined);

describe('the areas before 1848 of the list of M4.8.8', () => {
  // BND-01
  it.each(ROWS)(
    'gives $polity on $first the kinds and the last day of the Spec, and low confidence',
    ({ end, first, next, polity, precision, startKind }) => {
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
    }
  );

  // BND-01
  it.each(CHANGED_STARTS)(
    'draws the $polity area on $first and not the day before',
    ({ first, place, polity }) => {
      expectHoldsOnNotOff(polity, pointOf(place!), first, dayBefore(first));
    }
  );

  // BND-01
  it.each(MOVED_STARTS)(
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
  it.each(ENDS)(
    'draws the $polity area the day before its end and not on it',
    ({ end, place, polity }) => {
      expectHoldsOnNotOff(polity, pointOf(place!), dayBefore(end![0]), end![0]);
    }
  );

  // BND-10
  it('starts no shape of the six areas on 1847-12-17', () => {
    for (const polity of [
      'gcaleka',
      'gqunukhwebe',
      'mpondo',
      'ndlambe',
      'ngqika',
      'thembu',
    ]) {
      expect(startsOf(AREAS, polity)).not.toContain('1847-12-17');
    }
  });

  // BND-10
  it('gives Peddie to the Gonaqua, then to both, then to the Gqunukhwebe', () => {
    expect(areasAt(PEDDIE, '1752-05-31')).toEqual(['gonaqua']);
    expect(areasAt(PEDDIE, '1752-06-01')).toEqual(['gonaqua', 'gqunukhwebe']);
    expect(areasAt(PEDDIE, '1774-12-31')).toEqual(['gonaqua', 'gqunukhwebe']);
    expect(areasAt(PEDDIE, '1775-01-01')).toEqual(['gqunukhwebe']);
  });

  // BND-01
  it('joins each shape of the Gqunukhwebe to the next from 1752-06-01 to 1858-01-01', () => {
    const shapes = shapesOf('gqunukhwebe').filter(
      ({ validFrom }) =>
        validFrom >= toDay('1752-06-01') && validFrom <= toDay('1858-01-01')
    );

    expect(fromDay(shapes[0].validFrom)).toBe('1752-06-01');
    for (const [index, shape] of shapes.slice(0, -1).entries()) {
      expect(shape.validTo).toBe(shapes[index + 1].validFrom);
    }
    expect(fromDay(shapes.at(-1)!.validFrom)).toBe('1858-01-01');
  });

  // BND-10
  it('gives Bathurst to the Gqunukhwebe until 1812-01-13 and not from 1812-01-14', () => {
    const bathurst = positionOf(BATHURST);

    expect(areasAt(bathurst, '1809-10-01')).toContain('gqunukhwebe');
    expect(areasAt(bathurst, '1812-01-13')).toContain('gqunukhwebe');
    expect(areasAt(bathurst, '1812-01-14')).not.toContain('gqunukhwebe');
  });

  // BND-10
  it('gives the coast south of Peddie to the Gqunukhwebe at the end of 1847 and 1852', () => {
    expect(areasAt(COAST_SOUTH_OF_PEDDIE, '1847-12-31')).toContain(
      'gqunukhwebe'
    );
    expect(areasAt(COAST_SOUTH_OF_PEDDIE, '1852-12-31')).toContain(
      'gqunukhwebe'
    );
  });

  // BND-10
  it('holds the land between the Bashee and the Umtata for the Thembu except from 1846-08-01 to 1847-12-31', () => {
    expect(areasAt(BASHEE_UMTATA, '1838-01-01')).toContain('thembu');
    expect(areasAt(BASHEE_UMTATA, '1846-07-31')).toContain('thembu');
    expect(areasAt(BASHEE_UMTATA, '1846-08-01')).not.toContain('thembu');
    expect(areasAt(BASHEE_UMTATA, '1847-12-31')).not.toContain('thembu');
    expect(areasAt(BASHEE_UMTATA, '1848-01-01')).toContain('thembu');
  });

  // BND-10
  it('keeps the Ndlambe west of the lower Kei and the Ngqika on the Kabusi on 1847-12-17', () => {
    expect(areasAt(LOWER_KEI, '1847-12-17')).toContain('ndlambe');
    expect(areasAt(KABUSI, '1847-12-17')).toContain('ngqika');
  });

  // BND-10
  it('starts the Zulu and the Basotho shapes that hold Newcastle and Mekuatling on 1837-01-01', () => {
    expect(areasAt(NEWCASTLE, '1836-12-31')).not.toContain('zulu');
    expect(areasAt(NEWCASTLE, '1837-01-01')).toContain('zulu');
    expect(areasAt(MEKUATLING, '1836-12-31')).not.toContain('basotho');
    expect(areasAt(MEKUATLING, '1837-01-01')).toContain('basotho');
  });

  // BND-10
  it('gives Pietermaritzburg to the Bhaca, the Bhele and the Kunene, and then to the Bhaca only, then to none', () => {
    const natal = ['bhaca', 'bhele', 'kunene'];
    const others = ['hlubi', 'ngwane', 'zizi'];
    const on = areasAt(PIETERMARITZBURG, '1820-01-01');

    expect(on).toEqual(expect.arrayContaining(natal));
    for (const polity of others) {
      expect(on).not.toContain(polity);
    }
    expect(areasAt(PIETERMARITZBURG, '1824-12-20')).toEqual(['bhaca']);
    for (const polity of [...natal, ...others]) {
      expect(areasAt(PIETERMARITZBURG, '1831-01-01')).not.toContain(polity);
    }
  });

  // BND-10
  it.each<[string, Position, string, string]>([
    ['mbo', TUGELA_MOUTH, '1652-04-06', '1688-12-31'],
    ['magama', EAST_LONDON, '1687-01-01', '1688-02-29'],
    ['tembe', DELAGOA_SOUTH_SHORE, '1721-01-01', '1875-07-23'],
    ['xolo', XOLO, '1847-01-01', '1865-12-31'],
  ])(
    'gives the new group %s its place on both days',
    (polity, place, ...days) => {
      for (const day of days) {
        expect(areasAt(place, day)).toContain(polity);
      }
    }
  );

  // BND-10
  it('names the Ngqika "Rarabe (Ngqika)" to 1795-12-31 and "Gaika (Ngqika)" from 1796-01-01', () => {
    expect(rowsAt(RARABE_LAND, '1795-12-31')).toContainEqual({
      name: 'Rarabe (Ngqika)',
      type: APPROXIMATE,
    });
    expect(rowsAt(RARABE_LAND, '1796-01-01')).toContainEqual({
      name: 'Gaika (Ngqika)',
      type: APPROXIMATE,
    });
  });

  // BND-10
  it('names the three groups at Pietermaritzburg on 1820-01-01', () => {
    for (const name of [
      'Amabele (Bhele)',
      'Abasekunene (Kunene)',
      'Baca (Bhaca)',
    ]) {
      expect(rowsAt(PIETERMARITZBURG, '1820-01-01')).toContainEqual({
        name,
        type: APPROXIMATE,
      });
    }
  });

  // BND-01
  it.each(ROWS)(
    'gives the note of $polity on $first its page and its start',
    row => {
      const note = noteOf(row.polity, row.first);

      expect(note).toMatch(/\bpp?\. \d/);
      expect(note).toMatch(/\b(arrived|formed|first recorded|starts on)\b/);

      if (row.precision !== 'day') {
        expect(note).toContain(`The date is only the ${row.precision}.`);
      }

      if (row.end !== undefined) {
        expect(note).toMatch(
          row.end[1] === 'record'
            ? /\blast record(ed)?\b/
            : /\b(left|ends on that event)\b/
        );
      }
    }
  );

  // BND-10
  it.each(SHARED_DAY)(
    'says in the note of $polity on 1820-01-01 that no source dates an arrival',
    ({ polity }) => {
      expect(noteOf(polity, '1820-01-01')).toContain(
        'The day is a first record, and no source dates an arrival.'
      );
    }
  );

  // BND-10
  it('says in the notes of the limits that the words give none', () => {
    for (const [polity, first] of [
      ['magama', '1687-01-01'],
      ['tembe', '1721-01-01'],
    ]) {
      expect(noteOf(polity, first)).toContain('The words give no limit');
    }
  });

  // BND-10
  it('counts the same shapes of 1820-01-01 as the data', () => {
    const inData = AREAS.filter(
      ({ validFrom }) => validFrom === toDay('1820-01-01')
    ).map(({ polity }) => polity);

    expect(inData.toSorted()).toEqual(
      SHARED_DAY.map(({ polity }) => polity).toSorted()
    );
    expect(SHARED_DAY).toHaveLength(10);
  });
});
