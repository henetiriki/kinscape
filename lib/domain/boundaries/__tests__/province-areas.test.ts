import { describe, expect, it } from 'vitest';

import {
  CARLETONVILLE as CARLETONVILLE_POINT,
  KOKSTAD,
  MALUTI,
  PONGOLA,
  WALVIS_BAY,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { politiesAt } from '@ks/lib/domain/boundaries/polities-at.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

type Position = [number, number];

const DATA = loadAppData();
const VERSIONS = DATA.boundaries;

const read = (name: string) =>
  VERSIONS.filter(({ file }) => file.endsWith(`/${name}.geojson`));

/** The ids of the Polities that hold `point`, as [lat, lon], on `date`. */
const idsAt = ([latitude, longitude]: Position, date: string): string[] =>
  politiesAt({ latitude, longitude }, toDay(date), DATA).map(
    ({ polity }) => polity
  );

const versionsOf = (polity: string, from: string) =>
  VERSIONS.filter(
    version => version.polity === polity && version.validFrom === toDay(from)
  ).map(({ confidence, source }) => [confidence, source]);

/** [lat, lon] */
const BUSHBUCKRIDGE: Position = [-24.84, 31.07];
const CARLETONVILLE: Position = [
  CARLETONVILLE_POINT.latitude,
  CARLETONVILLE_POINT.longitude,
];
const MATATIELE: Position = [-30.34, 28.81];
const MERAFONG: Position = [-26.3197, 27.4009];
const KOKSTAD_AT: Position = [KOKSTAD.latitude, KOKSTAD.longitude];
const MALUTI_AT: Position = [MALUTI.latitude, MALUTI.longitude];
const PONGOLA_AT: Position = [PONGOLA.latitude, PONGOLA.longitude];
/** [lat, lon] A place in the strip that the Western Cape has from 1994-04-27 (M4.8.17). */
const WESTERN_CAPE_STRIP: Position = [-30.699, 18.336];

describe('province areas (B1344)', () => {
  // BND-01
  it('puts Bushbuckridge in Northern Province on 2000-01-01', () => {
    expect(idsAt(BUSHBUCKRIDGE, '2000-01-01')).toEqual(['limpopo']);
  });

  // BND-01
  it('puts Carletonville in North West on 2007-01-01 and in Gauteng on 2010-01-01', () => {
    expect(idsAt(CARLETONVILLE, '2007-01-01')).toEqual(['north-west']);
    expect(idsAt(CARLETONVILLE, '2010-01-01')).toEqual(['gauteng']);
  });

  // BND-01
  it('puts Merafong in North West on 2006-03-02 and in Gauteng on 2009-04-03', () => {
    expect(idsAt(MERAFONG, '2006-03-02')).toEqual(['north-west']);
    expect(idsAt(MERAFONG, '2009-04-03')).toEqual(['gauteng']);
  });

  // BND-01
  it.each([
    ['1978-03-31', 'cape-of-good-hope'],
    ['1978-04-01', 'natal'],
    ['1985-01-01', 'natal'],
    ['1994-04-26', 'natal'],
    ['1994-04-27', 'kwazulu-natal'],
    ['2006-03-01', 'eastern-cape'],
  ])('puts Matatiele in the Polity that holds it on %s: %s', (date, polity) => {
    expect(idsAt(MATATIELE, date)).toEqual([polity]);
  });

  // BND-01
  it.each([
    ['1978-03-31', 'cape-of-good-hope'],
    ['1978-04-01', 'natal'],
    ['1994-03-15', 'natal'],
  ])('puts Kokstad in the Polity that holds it on %s: %s', (date, polity) => {
    expect(idsAt(KOKSTAD_AT, date)).toEqual([polity]);
  });

  // BND-01
  it.each(['1978-04-01', '1994-04-26'])(
    'keeps Maluti in the Cape on %s',
    date => {
      expect(idsAt(MALUTI_AT, date)).toEqual(['cape-of-good-hope']);
    }
  );

  // BND-01
  it.each(['1994-04-27', '2006-02-28', '2006-03-01'])(
    'puts the strip of the Western Cape in the Western Cape on %s',
    date => {
      expect(idsAt(WESTERN_CAPE_STRIP, date)).toEqual(['western-cape']);
    }
  );

  // BND-01
  it('puts Pongola in the Transvaal on 1994-04-26 and in KwaZulu-Natal on 1994-04-27', () => {
    expect(idsAt(PONGOLA_AT, '1994-04-26')).toEqual(['transvaal']);
    expect(idsAt(PONGOLA_AT, '1994-04-27')).toEqual(['kwazulu-natal']);
  });

  // BND-01
  it('puts Walvis Bay in no Polity on 1994-03-15', () => {
    expect(
      idsAt([WALVIS_BAY.latitude, WALVIS_BAY.longitude], '1994-03-15')
    ).toEqual([]);
  });

  // BND-01: each point lies in the area's HDX admin 3 outline and in its afrith 1994 province.
  it.each([
    ['Merafong', 'gauteng', 'north-west', MERAFONG],
    ['Bushbuckridge', 'limpopo', 'mpumalanga', [-24.7092, 31.1803]],
    ['Matatiele', 'kwazulu-natal', 'eastern-cape', [-30.3834, 29.0329]],
    ['Umzimkhulu', 'eastern-cape', 'kwazulu-natal', [-30.2917, 29.7377]],
    ['Groblersdal', 'mpumalanga', 'limpopo', [-25.2506, 29.554]],
    ['Moshaweng', 'north-west', 'northern-cape', [-26.919, 23.3276]],
  ] as const)(
    'moves %s from %s to %s at the Twelfth Amendment',
    (_area, from, to, point) => {
      expect(idsAt([...point], '2006-02-28')).toEqual([from]);
      expect(idsAt([...point], '2006-03-02')).toEqual([to]);
    }
  );

  // BND-01, BND-05, NFR-08
  it('gives the nine 1994 provinces high confidence and their sources', () => {
    const old = read('1994').map(({ confidence, polity, source }) => [
      polity,
      confidence,
      source,
    ]);

    const today = ['free-state', 'western-cape'];

    expect(old).toHaveLength(9);
    expect(old.filter(([polity]) => today.includes(polity))).toEqual(
      today.map(polity => [polity, 'high', 'natural-earth-admin-1'])
    );
    expect(old.filter(([polity]) => !today.includes(polity))).toEqual(
      old
        .filter(([polity]) => !today.includes(polity))
        .map(([polity]) => [polity, 'high', 'afrith-provinces-1994'])
    );
  });

  // BND-01, BND-05, NFR-08
  it('gives Natal from 1978-04-01, and Gauteng and North West of 2006, low confidence and their sources', () => {
    expect(versionsOf('natal', '1978-04-01')).toEqual([
      ['low', 'afrith-provinces-1994'],
    ]);
    for (const polity of ['gauteng', 'north-west']) {
      expect(versionsOf(polity, '2006-03-01')).toEqual([
        ['low', 'hdx-cod-ab-zaf'],
      ]);
    }
  });

  // BND-05
  it('keeps each 1910 version low confidence', () => {
    expect(read('1910').every(({ confidence }) => confidence === 'low')).toBe(
      true
    );
  });
});
