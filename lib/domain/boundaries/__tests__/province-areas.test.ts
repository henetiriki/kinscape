import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import type { Day } from '@ks/lib/domain/boundaries/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { isCurrentOn } from '@ks/lib/domain/validity/validity.mts';

type Position = [number, number];
type Version = {
  geometry: { coordinates: Position[][][]; type: 'MultiPolygon' };
  properties: {
    confidence: 'high' | 'low';
    polity: string;
    source: string;
    validFrom: Day;
    validTo: Day | null;
  };
};

const read = (file: string): Version[] =>
  JSON.parse(readFileSync(`data/boundaries/${file}.geojson`, 'utf8')).features;

const VERSIONS = ['1910', '1994', 'today'].flatMap(read);

/** Even-odd ray cast over every ring, so a hole counts as outside. */
const inside = ([lon, lat]: Position, rings: Position[][]): boolean =>
  rings.reduce(
    (odd, ring) =>
      ring.reduce((crossed, [x1, y1], index) => {
        const [x0, y0] = ring[index === 0 ? ring.length - 1 : index - 1];

        return y0 > lat !== y1 > lat &&
          lon < ((x1 - x0) * (lat - y0)) / (y1 - y0) + x0
          ? !crossed
          : crossed;
      }, odd),
    false
  );

/** The Polities whose version on `date` holds `point`, as [lat, lon]. */
const politiesAt = ([lat, lon]: Position, date: string): string[] => {
  const day = toDay(date);

  return VERSIONS.filter(
    ({ geometry, properties }) =>
      isCurrentOn(properties, day) &&
      geometry.coordinates.some(polygon => inside([lon, lat], polygon))
  ).map(({ properties }) => properties.polity);
};

const versionsOf = (polity: string, from: string) =>
  VERSIONS.filter(
    ({ properties }) =>
      properties.polity === polity && properties.validFrom === toDay(from)
  ).map(({ properties }) => [properties.confidence, properties.source]);

/** [lat, lon] */
const BUSHBUCKRIDGE: Position = [-24.84, 31.07];
const CARLETONVILLE: Position = [-26.36, 27.4];
const KOKSTAD: Position = [-30.55, 29.42];
const MATATIELE: Position = [-30.34, 28.81];
const WALVIS_BAY: Position = [-22.96, 14.51];

describe('province areas (B1344)', () => {
  // BND-01
  it('puts Bushbuckridge in Northern Province on 2000-01-01', () => {
    expect(politiesAt(BUSHBUCKRIDGE, '2000-01-01')).toEqual(['limpopo']);
  });

  // BND-01
  it('puts Carletonville in North West on 2007-01-01 and in Gauteng on 2010-01-01', () => {
    expect(politiesAt(CARLETONVILLE, '2007-01-01')).toEqual(['north-west']);
    expect(politiesAt(CARLETONVILLE, '2010-01-01')).toEqual(['gauteng']);
  });

  // BND-01
  it.each(['1985-01-01', '1994-03-15'])(
    'puts Kokstad in Natal and Matatiele in the Cape on %s',
    date => {
      expect(politiesAt(KOKSTAD, date)).toEqual(['natal']);
      expect(politiesAt(MATATIELE, date)).toEqual(['cape-of-good-hope']);
    }
  );

  // BND-01
  it('puts Walvis Bay in no Polity on 1994-03-15', () => {
    expect(politiesAt(WALVIS_BAY, '1994-03-15')).toEqual([]);
  });

  // BND-01: each point lies in the area's HDX admin 3 outline and in its afrith 1994 province.
  it.each([
    ['Merafong', 'gauteng', 'north-west', [-26.3197, 27.4009]],
    ['Bushbuckridge', 'limpopo', 'mpumalanga', [-24.7092, 31.1803]],
    ['Matatiele', 'kwazulu-natal', 'eastern-cape', [-30.3834, 29.0329]],
    ['Umzimkhulu', 'eastern-cape', 'kwazulu-natal', [-30.2917, 29.7377]],
    ['Groblersdal', 'mpumalanga', 'limpopo', [-25.2506, 29.554]],
    ['Moshaweng', 'north-west', 'northern-cape', [-26.919, 23.3276]],
  ] as const)(
    'moves %s from %s to %s at the Twelfth Amendment',
    (_area, from, to, point) => {
      expect(politiesAt([...point], '2006-02-28')).toEqual([from]);
      expect(politiesAt([...point], '2006-03-02')).toEqual([to]);
    }
  );

  // BND-01, BND-05, NFR-08
  it('gives the nine 1994 provinces high confidence and their sources', () => {
    const old = read('1994').map(({ properties }) => [
      properties.polity,
      properties.confidence,
      properties.source,
    ]);

    expect(old).toHaveLength(9);
    expect(old).toContainEqual([
      'free-state',
      'high',
      'natural-earth-admin-1-v4',
    ]);
    expect(old.filter(([polity]) => polity !== 'free-state')).toEqual(
      old
        .filter(([polity]) => polity !== 'free-state')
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
    expect(
      read('1910').every(({ properties }) => properties.confidence === 'low')
    ).toBe(true);
  });
});
