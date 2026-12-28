import { describe, expect, it } from 'vitest';

import type {
  Point,
  Position,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  AREAS,
  areasAt,
  capeAt,
  DATA,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BUSHMANS_SOURCES as BUSHMANS_POINT,
  ZIBI as ZIBI_POINT,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { asDay, fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { chainOn } from '@ks/lib/domain/pins/chain.mts';
import { current } from '@ks/lib/domain/validity/validity.mts';

const APPROXIMATE = 'Approximate area';

const tuple = ({ latitude, longitude }: Point): Position => [
  latitude,
  longitude,
];

const AMATHOLE: Position = [-32.67, 27.0];
const BUSHMANS_SOURCES = tuple(BUSHMANS_POINT);
const CALEDON: Position = [-29.45, 27.7];
const KEI: Position = [-32.5, 28.3];
const PEDDIE: Position = [-33.195, 27.12];
const UMZIMVUBU: Position = [-31.25, 29.8];
const ZIBI = tuple(ZIBI_POINT);
const ZULULAND: Position = [-28.3, 31.3];

/** The 11 groups that no earlier plan drew, with the day each first appears. */
const NEW_GROUPS: [string, string][] = [
  ['mfengu', '1835-05-14'],
  ['zulu', '1836-01-01'],
  ['basotho', '1836-01-01'],
  ['tlokwa', '1836-01-01'],
  ['taung', '1837-01-01'],
  ['swazi', '1840-01-01'],
  ['bhaca', '1840-01-01'],
  ['mpondomise', '1844-01-01'],
  ['xesibe', '1844-01-01'],
  ['hlubi', '1849-12-01'],
  ['bomvana', '1857-01-01'],
];

const CONTINUING = [
  'gcaleka',
  'gqunukhwebe',
  'mpondo',
  'ndlambe',
  'ngqika',
  'thembu',
];

const SOUTH_EAST = new Set([
  ...NEW_GROUPS.map(([polity]) => polity),
  ...CONTINUING,
]);

const END = toDay('1871-10-27');

/** The shapes that M4.4.10 adds before 1871-10-27, as the Polity and the first day. */
const LATER_SHAPES = new Set([
  'basotho/1868-03-12',
  'ndlambe/1864-09-01',
  'swazi/1865-01-01',
]);

/** Every shape of a group of this Spec that starts before 1871-10-27. */
const ALL_AREAS = AREAS.filter(
  ({ polity, validFrom }) =>
    SOUTH_EAST.has(polity) &&
    (!CONTINUING.includes(polity) || validFrom >= toDay('1847-12-17')) &&
    validFrom < END
);

/** The shapes of this Spec: every shape of a new group, and each shape of a continuing group from 1847-12-17. */
const SE_AREAS = ALL_AREAS.filter(
  ({ polity, validFrom }) =>
    !LATER_SHAPES.has(`${polity}/${fromDay(validFrom)}`)
);

const dayBefore = (date: string) => fromDay(asDay(toDay(date) - 1));

/** The areas of this Spec that the map draws on a day, by Polity id. */
const drawn = (date: string) =>
  [
    ...new Set(current(ALL_AREAS, toDay(date)).map(({ polity }) => polity)),
  ].toSorted((a, b) => a.localeCompare(b));

/** One row of the plan for each shape: the Polity, its name, its first day and a place inside each part. */
const FIRST_DAYS: [string, string, string, Position][] = [
  ['gcaleka', 'Galeka (Gcaleka)', '1847-12-17', KEI],
  ['gcaleka', 'Galeka (Gcaleka)', '1858-02-25', [-32.12, 28.98]],
  ['gcaleka', 'Galeka (Gcaleka)', '1864-09-01', [-32.5, 28.4]],
  ['ngqika', 'Gaika (Ngqika)', '1847-12-17', AMATHOLE],
  ['ngqika', 'Gaika (Ngqika)', '1853-03-09', [-32.55, 27.6]],
  ['ngqika', 'Gaika (Ngqika)', '1858-01-01', [-32.3, 27.14]],
  ['ndlambe', 'Ndlambe', '1847-12-17', [-32.9, 27.75]],
  ['ndlambe', 'Ndlambe', '1858-08-01', [-32.15, 28.3]],
  ['ndlambe', 'Ndlambe', '1858-08-01', [-32.8, 27.35]],
  ['gqunukhwebe', 'Gunukwebe (Gqunukhwebe)', '1848-01-01', [-32.05, 26.6]],
  ['gqunukhwebe', 'Gunukwebe (Gqunukhwebe)', '1847-12-17', [-33.05, 27.65]],
  ['gqunukhwebe', 'Gunukwebe (Gqunukhwebe)', '1853-01-01', [-32.85, 27.0]],
  ['gqunukhwebe', 'Gunukwebe (Gqunukhwebe)', '1853-01-01', [-33.17, 26.95]],
  ['gqunukhwebe', 'Gunukwebe (Gqunukhwebe)', '1858-01-01', [-32.85, 27.0]],
  ['thembu', 'Tembu (Thembu)', '1847-12-17', [-31.9, 27.2]],
  ['thembu', 'Tembu (Thembu)', '1847-12-17', [-32.05, 28.9]],
  ['thembu', 'Tembu (Thembu)', '1853-01-01', [-31.7, 27.2]],
  ['thembu', 'Tembu (Thembu)', '1865-01-01', [-31.52, 27.7]],
  ['mfengu', 'Fingo (Mfengu)', '1835-05-14', PEDDIE],
  ['mfengu', 'Fingo (Mfengu)', '1847-12-01', [-32.79, 26.83]],
  ['mfengu', 'Fingo (Mfengu)', '1853-01-01', [-31.85, 26.8]],
  ['mfengu', 'Fingo (Mfengu)', '1858-01-01', [-32.3, 28.2]],
  ['mfengu', 'Fingo (Mfengu)', '1865-01-01', [-32.2, 27.93]],
  ['mpondo', 'Pondo (Mpondo)', '1847-12-17', UMZIMVUBU],
  ['mpondo', 'Pondo (Mpondo)', '1866-01-01', [-31.1, 30.0]],
  ['zulu', 'Zulu', '1836-01-01', [-28.5, 31.3]],
  ['zulu', 'Zulu', '1843-10-05', ZULULAND],
  ['zulu', 'Zulu', '1854-09-08', [-28.3, 31.4]],
  ['swazi', 'Swazi', '1840-01-01', [-27.0, 31.5]],
  ['swazi', 'Swazi', '1855-01-01', [-27.0, 31.5]],
  ['bomvana', 'Bomvana', '1857-01-01', [-31.9, 29.1]],
  ['mpondomise', 'Pondomsi (Mpondomise)', '1844-01-01', [-31.18, 28.87]],
  ['bhaca', 'Baca (Bhaca)', '1840-01-01', [-30.85, 29.1]],
  ['xesibe', 'Xesibe', '1844-01-01', [-30.8, 29.4]],
  ['hlubi', 'Hlubi', '1849-12-01', BUSHMANS_SOURCES],
  ['hlubi', 'Hlubi', '1869-03-01', BUSHMANS_SOURCES],
  ['hlubi', 'Hlubi', '1869-03-01', ZIBI],
  ['basotho', 'Basuto (Basotho)', '1836-01-01', CALEDON],
  ['basotho', 'Basuto (Basotho)', '1845-01-01', [-29.95, 27.3]],
  ['basotho', 'Basuto (Basotho)', '1858-09-29', CALEDON],
  ['basotho', 'Basuto (Basotho)', '1858-09-29', [-30.45, 28.7]],
  ['basotho', 'Basuto (Basotho)', '1866-04-03', CALEDON],
  ['basotho', 'Basuto (Basotho)', '1866-04-03', [-30.35, 29.05]],
  ['tlokwa', 'Batlokua (Tlokwa)', '1836-01-01', [-28.7, 28.1]],
  ['tlokwa', 'Batlokua (Tlokwa)', '1853-01-01', [-30.8, 27.25]],
  ['tlokwa', 'Batlokua (Tlokwa)', '1853-01-01', [-30.45, 28.75]],
  ['tlokwa', 'Batlokua (Tlokwa)', '1869-03-01', [-30.9, 28.55]],
  ['taung', 'Bataung (Taung)', '1837-01-01', [-29.05, 27.3]],
  ['taung', 'Bataung (Taung)', '1845-01-01', [-28.05, 28.3]],
  ['taung', 'Bataung (Taung)', '1853-04-01', [-29.05, 27.3]],
  ['taung', 'Bataung (Taung)', '1869-01-01', [-29.7, 27.45]],
];

const rowsAt = ([latitude, longitude]: Position, date: string) =>
  chainOn({ latitude, longitude }, toDay(date), DATA);

describe('the southern and eastern African areas to 1871', () => {
  // BND-10
  it.each(FIRST_DAYS)(
    'names %s as %s on %s, then "Approximate area"',
    (_polity, name, date, place) => {
      expect(rowsAt(place, date)).toContainEqual({ name, type: APPROXIMATE });
    }
  );

  // BND-10: each shape of the plan starts on its day.
  it.each(FIRST_DAYS)('starts a shape of %s on %s', (polity, _name, date) => {
    expect(
      SE_AREAS.filter(area => area.polity === polity).map(({ validFrom }) =>
        fromDay(validFrom)
      )
    ).toContain(date);
  });

  // BND-01
  it.each(NEW_GROUPS)(
    'draws no area of %s on the day before %s',
    (polity, date) => {
      expect(drawn(dayBefore(date))).not.toContain(polity);
      expect(drawn(date)).toContain(polity);
    }
  );

  // BND-10: the Spec draws 44 shapes.
  it('draws 44 shapes of 17 groups', () => {
    expect(SE_AREAS).toHaveLength(44);
    expect(new Set(SE_AREAS.map(({ polity }) => polity)).size).toBe(17);
  });

  // BND-01: D1 A. The areas of 1850 stand at named places on the land of the colonies.
  it.each<[string, Position, string, string]>([
    ['ngqika', AMATHOLE, '1850-01-01', 'british-kaffraria'],
    ['gcaleka', KEI, '1850-01-01', ''],
    ['mpondo', UMZIMVUBU, '1850-01-01', ''],
    ['mfengu', PEDDIE, '1850-01-01', 'cape-colony'],
    ['hlubi', BUSHMANS_SOURCES, '1850-01-01', 'colony-of-natal'],
    ['zulu', ZULULAND, '1850-01-01', ''],
    ['basotho', CALEDON, '1850-01-01', ''],
  ])('shows %s at %s on %s', (polity, place, date, colony) => {
    expect(areasAt(place, date)).toContain(polity);
    if (colony !== '') {
      expect(capeAt(place, date).map(row => row.polity)).toContain(colony);
    }
  });

  // BND-01: the Basotho area of Nomansland starts on 1868-03-12, when the Basuto Polity ends (M4.4.10).
  it('draws 17 groups on 1871-10-26', () => {
    expect(drawn('1871-10-26')).toHaveLength(17);
    expect(drawn('1868-03-11')).toContain('basotho');
    expect(drawn('1868-03-12')).toContain('basotho');
  });

  // BND-01: Theal gives Kamastone to Kama in January 1848, and Tulu his reserve in 1845.
  it('starts the Kamastone part of the Gqunukhwebe on 1848-01-01 and the Coal Spruit part of the Taung on 1845-01-01', () => {
    expect(areasAt([-32.05, 26.6], '1847-12-31')).not.toContain('gqunukhwebe');
    expect(areasAt([-32.05, 26.6], '1848-01-01')).toContain('gqunukhwebe');
    expect(areasAt([-33.05, 27.65], '1847-12-17')).toContain('gqunukhwebe');
    expect(areasAt([-28.05, 28.3], '1844-12-31')).not.toContain('taung');
    expect(areasAt([-28.05, 28.3], '1845-01-01')).toContain('taung');
    expect(areasAt([-29.05, 27.3], '1844-12-31')).toContain('taung');
  });

  // BND-10: the Swazi gave up the north bank of the Pongolo in 1855.
  it('holds the north bank of the Pongolo for the Swazi before 1855-01-01 and not after', () => {
    expect(areasAt([-27.38, 31.5], '1854-12-31')).toContain('swazi');
    expect(areasAt([-27.38, 31.5], '1855-01-01')).not.toContain('swazi');
  });

  // BND-10: the Zulu west limit moves from the Buffalo to the Blood river in 1854.
  it('moves the Zulu west limit from the Buffalo to the Blood river on 1854-09-08', () => {
    expect(areasAt([-28.0, 30.45], '1854-09-07')).toContain('zulu');
    expect(areasAt([-28.0, 30.45], '1854-09-08')).not.toContain('zulu');
  });

  // NFR-08
  it('has low confidence and a source row for each shape', () => {
    const sources = new Set(DATA.sources.map(({ id }) => id));

    expect(new Set(SE_AREAS.map(({ confidence }) => confidence))).toEqual(
      new Set(['low'])
    );
    expect([...new Set(SE_AREAS.map(({ source }) => source))]).toEqual([
      'theal-history-1795',
    ]);
    for (const { source } of SE_AREAS) {
      expect(sources.has(source)).toBe(true);
    }
  });
});
