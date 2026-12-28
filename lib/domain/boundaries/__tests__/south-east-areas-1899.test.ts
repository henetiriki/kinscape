import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  AREAS,
  drawnOf,
  holds,
  noticeNames,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  ALICE,
  BARBERTON,
  BUTTERWORTH,
  CALA,
  CATHCART,
  COFIMVABA,
  ELLIOT,
  ELLIOTDALE,
  ESHOWE,
  HERSCHEL,
  IDUTYWA,
  KAAPMUIDEN,
  KENTANI,
  KOKSTAD,
  KWANGWANASE,
  LIBODE,
  LOUWSBURG,
  LUSIKISIKI,
  LYDENBURG,
  MACLEAR,
  MAFETENG,
  MANZINI,
  MASERU,
  MATATIELE,
  MBABANE,
  MIDDLEDRIFT,
  MOUNT_AYLIFF,
  MOUNT_COKE,
  MOUNT_FRERE,
  MTHATHA,
  NELSPRUIT,
  NONGOMA,
  NQUTU,
  PIET_RETIEF,
  PORT_ST_JOHNS,
  QUMBU,
  QUTHING,
  RODE_VALLEY,
  SODWANA_BAY,
  STEYNSDORP,
  TSOLO,
  ULUNDI,
  UMZIMKULU,
  VRYHEID,
  WILLOWVALE,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { asDay, fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { AREA_TYPE_TEXT } from '@ks/lib/domain/pins/chain.mts';
import { readConfigs } from '@ks/scripts/map-shapes.mts';

const at = (latitude: number, longitude: number): Point => ({
  latitude,
  longitude,
});

/** The Ndlambe place that Mackinnon's families held near Mapasa. */
const MAPASA = at(-32.5, 28.15);
/** The Ndlambe place at the west end of Idutywa. */
const NDLAMBE_WEST = at(-32.8, 27.35);
/** A place in Nomansland between the Kenigha and the Tina, where Zibi lived. */
const ZIBI = at(-30.65, 28.72);
/** A place west of the Tina, where Lehana lived. */
const LEHANA = at(-30.9, 28.55);
/** A place in the old land of the Pondo, east of Qumbu, outside Pondoland. */
const PONDO_EAST_OF_QUMBU = at(-31.2, 29.05);
/** The sources of the Bushman's river in Natal. */
const BUSHMANS_SOURCES = at(-29.15, 29.7);

const THEAL_1795 = 'theal-history-1795';
const THEAL_1873 = 'theal-history-1873';
const HERTSLET = 'hertslet-africa';
const WAR_OFFICE = 'war-office-native-tribes';

/** The new and moved shapes of the Spec, steps 3 and 4: the Polity, the first day, the precision, the source, the places inside and the places outside. */
const ROWS: [string, string, string, string, Point[], Point[]][] = [
  [
    'gcaleka',
    '1878-02-07',
    'day',
    THEAL_1873,
    [WILLOWVALE, ELLIOTDALE],
    [KENTANI],
  ],
  [
    'gcaleka',
    '1881-06-28',
    'day',
    THEAL_1873,
    [WILLOWVALE, ELLIOTDALE],
    [KENTANI],
  ],
  ['ngqika', '1878-01-01', 'year', THEAL_1873, [KENTANI, ALICE], [CATHCART]],
  ['ndlambe', '1864-09-01', 'month', THEAL_1873, [IDUTYWA, MAPASA], [KENTANI]],
  ['ndlambe', '1877-11-19', 'day', THEAL_1873, [IDUTYWA], [MAPASA]],
  ['ndlambe', '1878-01-01', 'year', THEAL_1873, [IDUTYWA], [NDLAMBE_WEST]],
  [
    'gqunukhwebe',
    '1871-10-27',
    'day',
    THEAL_1873,
    [MIDDLEDRIFT, MOUNT_COKE],
    [IDUTYWA],
  ],
  [
    'thembu',
    '1881-02-01',
    'month',
    THEAL_1873,
    [MTHATHA, COFIMVABA, CALA],
    [ELLIOT],
  ],
  [
    'mfengu',
    '1872-01-01',
    'year',
    THEAL_1873,
    [BUTTERWORTH, MACLEAR],
    [MATATIELE],
  ],
  [
    'mfengu',
    '1883-01-01',
    'year',
    THEAL_1873,
    [MACLEAR, QUMBU, TSOLO, MATATIELE],
    [MOUNT_FRERE],
  ],
  ['bomvana', '1871-10-27', 'day', THEAL_1873, [ELLIOTDALE], [MTHATHA]],
  [
    'mpondo',
    '1871-10-27',
    'day',
    THEAL_1873,
    [LUSIKISIKI, PORT_ST_JOHNS, MOUNT_AYLIFF, RODE_VALLEY],
    [KOKSTAD],
  ],
  [
    'mpondo',
    '1878-08-31',
    'day',
    THEAL_1873,
    [LUSIKISIKI, MOUNT_AYLIFF, RODE_VALLEY],
    [PORT_ST_JOHNS],
  ],
  [
    'mpondo',
    '1886-12-09',
    'day',
    HERTSLET,
    [LUSIKISIKI, LIBODE],
    [MOUNT_AYLIFF, RODE_VALLEY],
  ],
  [
    'mpondo',
    '1894-03-20',
    'day',
    HERTSLET,
    [PONDO_EAST_OF_QUMBU],
    [LUSIKISIKI, LIBODE],
  ],
  [
    'mpondo',
    '1894-09-25',
    'day',
    HERTSLET,
    [LUSIKISIKI, LIBODE],
    [MOUNT_AYLIFF],
  ],
  ['mpondomise', '1883-01-01', 'year', THEAL_1873, [QUMBU, TSOLO], [MACLEAR]],
  ['bhaca', '1883-01-01', 'year', THEAL_1873, [MOUNT_FRERE], [RODE_VALLEY]],
  [
    'xesibe',
    '1886-10-25',
    'day',
    HERTSLET,
    [MOUNT_AYLIFF],
    [KOKSTAD, RODE_VALLEY],
  ],
  [
    'zulu',
    '1887-05-19',
    'day',
    THEAL_1873,
    [VRYHEID, SODWANA_BAY],
    [ESHOWE, ULUNDI],
  ],
  [
    'zulu',
    '1888-12-09',
    'day',
    THEAL_1873,
    [VRYHEID, LOUWSBURG],
    [ESHOWE, SODWANA_BAY],
  ],
  [
    'zulu',
    '1897-12-30',
    'day',
    THEAL_1873,
    [ESHOWE, VRYHEID, SODWANA_BAY],
    [KWANGWANASE],
  ],
  [
    'swazi',
    '1865-01-01',
    'year',
    WAR_OFFICE,
    [BARBERTON, NELSPRUIT, KAAPMUIDEN, STEYNSDORP, MBABANE, MANZINI],
    [LYDENBURG, PIET_RETIEF],
  ],
  [
    'swazi',
    '1895-02-13',
    'day',
    WAR_OFFICE,
    [BARBERTON, NELSPRUIT, KAAPMUIDEN, STEYNSDORP],
    [MBABANE, MANZINI],
  ],
  [
    'hlubi',
    '1873-11-04',
    'day',
    THEAL_1795,
    [ZIBI, UMZIMKULU, KOKSTAD, MATATIELE],
    [BUSHMANS_SOURCES],
  ],
  [
    'hlubi',
    '1883-01-01',
    'year',
    THEAL_1795,
    [ZIBI, QUMBU],
    [KOKSTAD, MATATIELE],
  ],
  ['tlokwa', '1879-09-01', 'month', THEAL_1795, [LEHANA, NQUTU], [MATATIELE]],
  [
    'basotho',
    '1868-03-12',
    'day',
    THEAL_1795,
    [ZIBI, MATATIELE],
    [MASERU, MAFETENG],
  ],
  ['basotho', '1880-10-01', 'month', THEAL_1795, [ZIBI], [MATATIELE]],
  [
    'basotho',
    '1883-01-01',
    'year',
    THEAL_1795,
    [ZIBI, MATATIELE, QUMBU],
    [KOKSTAD],
  ],
  [
    'phuthi',
    '1867-01-01',
    'year',
    THEAL_1873,
    [QUTHING],
    [HERSCHEL, MATATIELE],
  ],
  [
    'phuthi',
    '1883-01-01',
    'year',
    THEAL_1873,
    [QUTHING, MATATIELE],
    [HERSCHEL],
  ],
  [
    'hlangweni',
    '1857-01-01',
    'year',
    THEAL_1795,
    [UMZIMKULU],
    [MATATIELE, KOKSTAD],
  ],
  [
    'hlangweni',
    '1883-01-01',
    'year',
    THEAL_1795,
    [UMZIMKULU, MATATIELE],
    [KOKSTAD],
  ],
  ['tonga', '1871-10-27', 'day', HERTSLET, [KWANGWANASE], [NONGOMA]],
  ['tonga', '1897-12-30', 'day', THEAL_1873, [KWANGWANASE], [NONGOMA]],
  // The two shapes of 1869-03-01 that move (D1).
  [
    'hlubi',
    '1869-03-01',
    'month',
    THEAL_1795,
    [BUSHMANS_SOURCES, ZIBI],
    [MATATIELE],
  ],
  ['tlokwa', '1869-03-01', 'month', THEAL_1795, [LEHANA], [MATATIELE]],
];

const NEW_GROUPS = ['hlangweni', 'phuthi', 'tonga'];

/** The 17 groups that continue from M4.3, and the three new groups. */
const GROUPS = new Set([
  ...NEW_GROUPS,
  'basotho',
  'bhaca',
  'bomvana',
  'gcaleka',
  'gqunukhwebe',
  'hlubi',
  'mfengu',
  'mpondo',
  'mpondomise',
  'ndlambe',
  'ngqika',
  'swazi',
  'taung',
  'thembu',
  'tlokwa',
  'xesibe',
  'zulu',
]);

const GROUP_AREAS = AREAS.filter(({ polity }) => GROUPS.has(polity));

/** The day before the first day of a new group, and its first day. */
const daysOf = (polity: string) => {
  const first = ROWS.filter(([id]) => id === polity)
    .map(([, from]) => from)
    .toSorted()[0];

  return [fromDay(asDay(toDay(first) - 1)), first];
};

const drawn = (date: string) => drawnOf(GROUP_AREAS, date);

const namesAt = (place: Point, date: string) =>
  noticeNames(place, date).map(([name]) => name);

describe('the African areas of the south and east, 1871 to 1899', () => {
  // BND-10
  it.each(ROWS)(
    'holds the places inside and not the places outside for %s on %s',
    (polity, from, _precision, _source, inside, outside) => {
      for (const place of inside) {
        expect(holds(polity, place, from), `${place.latitude}`).toBe(true);
      }
      for (const place of outside) {
        expect(holds(polity, place, from), `${place.latitude}`).toBe(false);
      }
    }
  );

  // BND-10, MAP-07
  it('names the Zulu at Ulundi on 1880-01-01, then "Approximate area"', () => {
    expect(noticeNames(ULUNDI, '1880-01-01')).toContainEqual([
      'Zulu',
      AREA_TYPE_TEXT,
    ]);
  });

  // BND-10, MAP-06
  it('names Zululand and not the Zulu at Eshowe on 1890-01-01, and the republic and the Zulu at Vryheid', () => {
    expect(namesAt(ESHOWE, '1890-01-01')).toContain('Zululand');
    expect(namesAt(ESHOWE, '1890-01-01')).not.toContain('Zulu');
    expect(namesAt(VRYHEID, '1890-01-01')).toEqual(
      expect.arrayContaining(['South African Republic', 'Zulu'])
    );
  });

  // MAP-06
  it('names Natal and the Zulu at Eshowe on 1898-01-01', () => {
    expect(namesAt(ESHOWE, '1898-01-01')).toEqual(
      expect.arrayContaining(['Colony of Natal', 'Zulu'])
    );
  });

  // BND-10, MAP-06
  it('names Pondoland and not the Pondo at Lusikisiki on 1894-06-01, and the Cape and the Pondo on 1895-01-01', () => {
    expect(namesAt(LUSIKISIKI, '1894-06-01')).toContain('Pondoland');
    expect(namesAt(LUSIKISIKI, '1894-06-01')).not.toContain('Pondo (Mpondo)');
    expect(namesAt(LUSIKISIKI, '1895-01-01')).toEqual(
      expect.arrayContaining(['Cape Colony (British)', 'Pondo (Mpondo)'])
    );
  });

  // BND-10, MAP-06
  it('names the republic and the Swazi at Barberton on 1896-01-01, and Swaziland and not the Swazi at Mbabane', () => {
    expect(namesAt(BARBERTON, '1896-01-01')).toEqual(
      expect.arrayContaining(['South African Republic', 'Swazi'])
    );
    expect(namesAt(MBABANE, '1896-01-01')).toContain('Swaziland');
    expect(namesAt(MBABANE, '1896-01-01')).not.toContain('Swazi');
  });

  // BND-01
  it.each<[string, Point, string, string]>([
    ['hlubi', BUSHMANS_SOURCES, '1873-11-03', '1873-11-04'],
    ['ndlambe', MAPASA, '1877-11-18', '1877-11-19'],
    ['gcaleka', KENTANI, '1878-02-06', '1878-02-07'],
    ['mpondo', PORT_ST_JOHNS, '1878-08-30', '1878-08-31'],
    ['mpondomise', QUMBU, '1880-10-22', '1880-10-23'],
    ['mpondo', MOUNT_AYLIFF, '1886-12-08', '1886-12-09'],
    ['zulu', ESHOWE, '1887-05-18', '1887-05-19'],
    ['zulu', SODWANA_BAY, '1888-12-08', '1888-12-09'],
    ['mpondo', LUSIKISIKI, '1894-03-19', '1894-03-20'],
    ['swazi', MBABANE, '1895-02-12', '1895-02-13'],
    ['tonga', KWANGWANASE, '1895-05-29', '1895-05-30'],
  ])('holds the place of %s on %s and not on %s', (polity, place, on, off) => {
    expect(holds(polity, place, on)).toBe(true);
    expect(holds(polity, place, off)).toBe(false);
  });

  // BND-01
  it.each<[string, Point, string, string]>([
    ['mpondomise', QUMBU, '1882-12-31', '1883-01-01'],
    ['mpondo', LUSIKISIKI, '1894-09-24', '1894-09-25'],
    ['zulu', ESHOWE, '1897-12-29', '1897-12-30'],
    ['tonga', KWANGWANASE, '1897-12-29', '1897-12-30'],
  ])(
    'does not hold the place of %s on %s and holds it on %s',
    (polity, place, off, on) => {
      expect(holds(polity, place, off)).toBe(false);
      expect(holds(polity, place, on)).toBe(true);
    }
  );

  // BND-01
  it.each(NEW_GROUPS)('draws %s from its first day and not before', polity => {
    const [before, first] = daysOf(polity);

    expect([before, first].map(day => drawn(day).includes(polity))).toEqual([
      false,
      true,
    ]);
  });

  // BND-01
  it('draws 19 of the 20 groups on 1871-10-26 and all 20 on 1871-10-27', () => {
    expect(GROUPS.size).toBe(20);
    expect(drawn('1871-10-26')).toHaveLength(19);
    expect(drawn('1871-10-26')).not.toContain('tonga');
    expect(drawn('1871-10-27')).toHaveLength(20);
  });

  // BND-01
  it('draws the 20 groups on 1899-10-10, and none on 1899-10-11', () => {
    expect(new Set(drawn('1899-10-10'))).toEqual(GROUPS);
    expect(drawn('1899-10-11')).toEqual([]);
  });

  // BND-01, NFR-08
  it('gives each new or moved shape low confidence, the source and the precision of the Spec, and a note with a page', () => {
    const configs = readConfigs('.').flatMap(({ polity, shapes }) =>
      shapes.map(shape => ({ ...shape, polity }))
    );

    expect(ROWS).toHaveLength(38);
    for (const [polity, from, precision, source] of ROWS) {
      const shape = configs.find(
        config => config.polity === polity && config.from === from
      )!;

      expect(shape.confidence, `${polity} ${from}`).toBe('low');
      expect(shape.precision, `${polity} ${from}`).toBe(precision);
      expect(shape.source, `${polity} ${from}`).toBe(source);
      expect(shape.note, `${polity} ${from}`).toMatch(
        /\b(vol\. \d, pp?\.|pp?\.) \d/
      );
      if (precision !== 'day') {
        expect(shape.note).toContain(`only the ${precision}`);
      }
    }
  });

  // BND-01
  it('gives the 20 groups the end day 1899-10-11', () => {
    const ends = readConfigs('.')
      .filter(({ polity }) => GROUPS.has(polity))
      .map(({ endDay }) => endDay);

    expect(ends).toHaveLength(20);
    expect(new Set(ends)).toEqual(new Set(['1899-10-11']));
  });
});
