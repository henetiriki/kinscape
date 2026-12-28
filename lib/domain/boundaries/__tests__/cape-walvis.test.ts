import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  CAPE_TOWN,
  configShapesOf,
  DATA,
  expectShapeStart,
  holds,
  noticeNames,
  pinDateOf,
  popupNamesAt,
  popupRowsAt,
  shapesOfAny,
  sortedShapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BARKLY_EAST,
  BOSHOF,
  BUTTERWORTH,
  CAPE_WALVIS,
  ELLIOTDALE,
  HARDING,
  HERSCHEL,
  IDUTYWA,
  KENTANI,
  KIMBERLEY,
  KOKSTAD,
  LIBODE,
  LUSIKISIKI,
  MAHIKENG,
  MOUNT_AYLIFF,
  MTHATHA,
  NORTH_CORNER,
  PORT_ST_JOHNS,
  RODE_VALLEY,
  ROOIBANK,
  SWAKOPMUND,
  TAUNG,
  VRYBURG,
  WALVIS_BAY,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { asDay, fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { chainOf, chainRowsOf } from '@ks/lib/domain/pins/chain.mts';

const CAPE = 'cape-colony';
const WALVIS = 'walvis-bay';
const CAPE_NAME = 'Cape Colony (British)';

/** The places of Spec step 3: the Polity of the shape that starts on the day holds each one in `inside` and none in `outside`. */
type Start = [string, string, Point[], Point[]];

const STARTS: Start[] = [
  ['1878-03-12', WALVIS, [WALVIS_BAY, ROOIBANK], [SWAKOPMUND]],
  [
    '1879-10-01',
    CAPE,
    [KOKSTAD, BUTTERWORTH, IDUTYWA],
    [MOUNT_AYLIFF, MTHATHA, KIMBERLEY],
  ],
  ['1880-10-15', CAPE, [KIMBERLEY], [TAUNG, BOSHOF]],
  ['1884-08-07', CAPE, [WALVIS_BAY], [SWAKOPMUND, PORT_ST_JOHNS]],
  ['1884-09-15', CAPE, [PORT_ST_JOHNS], [LIBODE, MTHATHA]],
  ['1885-08-26', CAPE, [MTHATHA, KENTANI, ELLIOTDALE], [MOUNT_AYLIFF, LIBODE]],
  ['1886-10-25', CAPE, [MOUNT_AYLIFF], [RODE_VALLEY]],
  ['1888-01-01', CAPE, [RODE_VALLEY], [LUSIKISIKI]],
  ['1894-09-25', CAPE, [LUSIKISIKI, LIBODE], [HARDING, VRYBURG]],
  ['1895-11-16', CAPE, [VRYBURG, MAHIKENG, NORTH_CORNER], [BOSHOF]],
];

/** Each place inside with each place outside, as the arguments of `expectShapeStart`. */
const PAIRS = STARTS.flatMap(([date, polity, inside, outside]) =>
  inside.flatMap(place =>
    outside.map((other): [string, string, Point, Point] => [
      date,
      polity,
      place,
      other,
    ])
  )
);

const dayBefore = (date: string) => fromDay(asDay(toDay(date) - 1));

/** The shapes of the Spec: the new shape of 1866 and the ten new ones. */
const SHAPES = sortedShapesOf(CAPE_WALVIS).filter(
  ({ polity, validFrom }) =>
    polity === WALVIS || validFrom >= toDay('1866-04-17')
);

/** The shape of the Cape that starts on `from`, with its parts. */
const capeShape = (from: string) =>
  shapesOfAny([CAPE]).find(({ validFrom }) => validFrom === toDay(from))!;

/** The note of the shape of a Polity that starts on `from`. */
const noteOf = (polity: string, from: string) =>
  configShapesOf([polity]).find(shape => shape.from === from)!.note;

describe('the Cape and Walvis Bay, 1871 to 1899', () => {
  // BND-01, MAP-06
  it('shows no Polity of the Spec at Walvis Bay on 1878-03-11', () => {
    expect(popupNamesAt(WALVIS_BAY, '1878-03-11')).toEqual([]);
  });

  // BND-01, MAP-06
  it.each(['1878-03-12', '1880-01-01', '1884-08-06'])(
    'gives the popup of Walvis Bay on %s as a Colony with no parent',
    date => {
      expect(popupRowsAt(WALVIS_BAY, date)).toEqual([['Walvis Bay', 'Colony']]);
    }
  );

  // BND-02, MAP-06
  it.each(['1884-08-07', '1890-01-01'])(
    'gives the popup of Walvis Bay on %s as the Cape, and no Walvis Bay',
    date => {
      expect(popupNamesAt(WALVIS_BAY, date)).toEqual([CAPE_NAME]);
    }
  );

  // BND-02, MAP-06
  it('keeps Walvis Bay as a part of the Cape shape of 1884-08-07, apart from the mainland', () => {
    const [mainland, walvis] = capeShape('1884-08-07').geometry.coordinates;

    expect(capeShape('1884-08-07').geometry.coordinates).toHaveLength(2);
    expect(mainland[0].every(([x]) => x > 16)).toBe(true);
    expect(walvis[0].every(([x]) => x < 15.2)).toBe(true);
    expect(capeShape('1884-09-15').geometry.coordinates).toHaveLength(3);
    expect(capeShape('1894-09-25').geometry.coordinates).toHaveLength(2);
  });

  // BND-02
  it.each<[Point, string, string[]]>([
    [KIMBERLEY, '1880-10-14', ['Griqualand West']],
    [KIMBERLEY, '1880-10-15', [CAPE_NAME]],
    [KIMBERLEY, '1881-01-01', [CAPE_NAME]],
    [VRYBURG, '1895-11-15', ['British Bechuanaland']],
    [VRYBURG, '1895-11-16', [CAPE_NAME]],
    [VRYBURG, '1896-01-01', [CAPE_NAME]],
  ])('names %j on %s: %j', (point, date, names) => {
    expect(popupNamesAt(point, date)).toEqual(names);
  });

  // BND-01
  it.each<[string, string[]]>([
    ['1895-11-15', []],
    ['1895-11-16', [CAPE_NAME]],
  ])('names the corner of the 25th parallel on %s: %j', (date, names) => {
    expect(popupNamesAt(NORTH_CORNER, date)).toEqual(names);
  });

  // BND-01
  it.each<[Point]>([[BARKLY_EAST], [HERSCHEL]])(
    'puts %j in the Cape on 1866-04-16, 1866-04-17, 1871-10-27 and 1899-10-10, and in no Polity on 1850-07-30',
    point => {
      for (const date of [
        '1866-04-16',
        '1866-04-17',
        '1871-10-27',
        '1899-10-10',
      ]) {
        expect(popupNamesAt(point, date), date).toEqual([CAPE_NAME]);
      }
      expect(popupNamesAt(point, '1850-07-30')).toEqual([]);
    }
  );

  // BND-01, BND-02
  it.each(PAIRS)(
    'starts the shape of %s (%s) with %j inside and %j outside',
    (...start) => {
      expectShapeStart(SHAPES, start);
    }
  );

  // BND-01, BND-02
  it.each(STARTS.filter(([, polity]) => polity === CAPE))(
    'shows the first place inside the Cape of %s on that day, and not on the day before',
    (date, polity, [first]) => {
      expect(holds(polity, first, dayBefore(date))).toBe(false);
      expect(holds(polity, first, date)).toBe(true);
    }
  );

  // BND-02
  it('gives a residence at Cape Town from 1870 to 1890 one row, the Cape', () => {
    const date = pinDateOf('BET', '1870', '1890');
    const [latitude, longitude] = CAPE_TOWN;

    expect(
      chainRowsOf(chainOf({ date }, date, { latitude, longitude }, DATA)).map(
        ({ name }) => name
      )
    ).toEqual([CAPE_NAME]);
  });

  // BND-02
  it('gives a residence at Kimberley from 1875 to 1890 Griqualand West, then the Cape, with no gap', () => {
    const date = pinDateOf('BET', '1875', '1890');

    expect(chainRowsOf(chainOf({ date }, date, KIMBERLEY, DATA))).toEqual([
      {
        days: '1 January 1875 – 14 October 1880',
        name: 'Griqualand West',
        type: 'Colony',
      },
      {
        days: '15 October 1880 – 31 December 1890',
        name: CAPE_NAME,
        type: 'Colony',
      },
    ]);
  });

  // BND-02, MAP-06
  it('gives the popup of Kimberley on 1885-01-01 the Cape alone, with no parent', () => {
    expect(noticeNames(KIMBERLEY, '1885-01-01')).toEqual([
      [CAPE_NAME, 'Colony'],
    ]);
  });

  // BND-05, MAP-01
  it('draws Walvis Bay solid and each shape of the Cape dashed, with the days of the Spec', () => {
    expect(
      SHAPES.map(
        ({ confidence, polity, validFrom, validTo }) =>
          `${polity} ${fromDay(validFrom)} to ${fromDay(validTo!)} ${confidence}`
      )
    ).toEqual([
      `${CAPE} 1866-04-17 to 1879-10-01 low`,
      `${WALVIS} 1878-03-12 to 1884-08-07 high`,
      `${CAPE} 1879-10-01 to 1880-10-15 low`,
      `${CAPE} 1880-10-15 to 1884-08-07 low`,
      `${CAPE} 1884-08-07 to 1884-09-15 low`,
      `${CAPE} 1884-09-15 to 1885-08-26 low`,
      `${CAPE} 1885-08-26 to 1886-10-25 low`,
      `${CAPE} 1886-10-25 to 1888-01-01 low`,
      `${CAPE} 1888-01-01 to 1894-09-25 low`,
      `${CAPE} 1894-09-25 to 1895-11-16 low`,
      `${CAPE} 1895-11-16 to 1899-10-11 low`,
    ]);
  });

  // BND-01
  it('draws no shape of the Spec on 1899-10-11', () => {
    for (const polity of CAPE_WALVIS) {
      for (const point of [VRYBURG, WALVIS_BAY, KIMBERLEY, NORTH_CORNER]) {
        expect(holds(polity, point, '1899-10-11')).toBe(false);
      }
    }
    for (const point of [VRYBURG, WALVIS_BAY, KIMBERLEY, NORTH_CORNER]) {
      expect(holds(CAPE, point, '1899-10-10')).toBe(true);
    }
    expect(SHAPES.every(({ validTo }) => validTo! <= toDay('1899-10-11'))).toBe(
      true
    );
  });

  // BND-01, NFR-08
  it('cites a source and a page for each new shape, and the precision of the Spec', () => {
    const configs = configShapesOf(CAPE_WALVIS).filter(
      ({ from }) => from >= '1878-03-12'
    );

    expect(configs.map(({ from }) => from)).toEqual([
      '1878-03-12',
      '1879-10-01',
      '1880-10-15',
      '1884-08-07',
      '1884-09-15',
      '1885-08-26',
      '1886-10-25',
      '1888-01-01',
      '1894-09-25',
      '1895-11-16',
    ]);
    expect(configs.map(({ precision }) => precision)).toEqual([
      ...Array<string>(7).fill('day'),
      'year',
      'day',
      'day',
    ]);
    expect(configs.map(({ source }) => source)).toEqual([
      'hertslet-africa',
      'theal-history-1873',
      'theal-history-1795',
      'hertslet-africa',
      'theal-history-1873',
      'hertslet-africa',
      'hertslet-africa',
      'theal-history-1873',
      'theal-history-1873',
      'hertslet-africa',
    ]);
    expect(
      configs.map(({ note }) =>
        /\b(?:Hertslet|Theal)[^.]*, vol\. \d, pp?\. \d/.test(note)
      )
    ).toEqual(Array<boolean>(10).fill(true));
    expect(
      configShapesOf([WALVIS, CAPE])
        .filter(({ from }) => from >= '1878-03-12')
        .map(({ confidence }) => confidence)
    ).toEqual(['high', ...Array<string>(9).fill('low')]);
  });

  // BND-01, NFR-08
  it('says in the notes who placed each border and what no text gives', () => {
    const cape1866 = noteOf(CAPE, '1866-04-17');

    for (const text of [
      'vol. 5, p. 75',
      '31 July 1850',
      'Wittebergen',
      'vol. 1, p. 313',
      '6 December 1861',
      'vol. 2, p. 609',
      'No text gives a day for the Barkly East land',
      '1 April 1873',
      'vol. 1, p. 11',
      'Ichaboe',
      'vol. 1, pp. 165–166',
    ]) {
      expect(cape1866).toContain(text);
    }
    expect(noteOf(WALVIS, '1878-03-12')).toContain('vol. 1, pp. 175–176');
    expect(noteOf(WALVIS, '1878-03-12')).toContain('Dyer');
    expect(noteOf(WALVIS, '1878-03-12')).toContain('14 December 1878');
    expect(noteOf(WALVIS, '1878-03-12')).toContain('Wrey');
    expect(noteOf(WALVIS, '1878-03-12')).toContain('23 May 1911');
    expect(noteOf(CAPE, '1879-10-01')).toContain('vol. 1, p. 42');
    expect(noteOf(CAPE, '1879-10-01')).toContain('11 October 1879');
    expect(noteOf(CAPE, '1880-10-15')).toContain('vol. 5, p. 303');
    expect(noteOf(CAPE, '1880-10-15')).toContain('18 March 1884');
    expect(noteOf(CAPE, '1884-08-07')).toContain('vol. 1, p. 176');
    expect(noteOf(CAPE, '1884-08-07')).toContain('18 December 1884');
    expect(noteOf(CAPE, '1884-09-15')).toContain('vol. 1, p. 181');
    expect(noteOf(CAPE, '1884-09-15')).toContain('an estimate');
    expect(noteOf(CAPE, '1885-08-26')).toContain('vol. 1, p. 178');
    expect(noteOf(CAPE, '1885-08-26')).toContain('13 July 1885');
    expect(noteOf(CAPE, '1886-10-25')).toContain('vol. 1, pp. 171–172');
    expect(noteOf(CAPE, '1886-10-25')).toContain('Xesibe');
    expect(noteOf(CAPE, '1888-01-01')).toContain('vol. 1, p. 170');
    expect(noteOf(CAPE, '1888-01-01')).toContain('only the year');
    expect(noteOf(CAPE, '1888-01-01')).toContain('9 December 1886');
    expect(noteOf(CAPE, '1894-09-25')).toContain('vol. 1, p. 222');
    expect(noteOf(CAPE, '1894-09-25')).toContain('promulgated');
    expect(noteOf(CAPE, '1895-11-16')).toContain('vol. 1, p. 179');
    expect(noteOf(CAPE, '1895-11-16')).toContain('3 October 1895');
  });
});
