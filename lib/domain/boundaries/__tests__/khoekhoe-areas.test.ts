import { describe, expect, it } from 'vitest';

import type { Position } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  AREAS,
  areasAt,
  at,
  CAPE_TOWN,
  DATA,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { chainOn } from '@ks/lib/domain/pins/chain.mts';

const APPROXIMATE = 'Approximate area';

const GRIQUATOWN: Position = [-28.85, 23.25];
const PHILIPPOLIS: Position = [-30.2, 25.27];

/** The first day of each shape, and a place inside it. */
const FIRST_DAYS: [string, string, string, Position][] = [
  ['goringhaiqua', 'Goringhaiqua', '1652-04-06', [-33.93, 18.86]],
  ['gorachouqua', 'Gorachouqua', '1652-04-06', [-33.73, 18.97]],
  ['goringhaikona', 'Goringhaikona', '1652-04-06', CAPE_TOWN],
  ['cochoqua', 'Cochoqua', '1652-04-06', [-33.46, 18.73]],
  ['grigriqua', 'Grigriqua', '1652-04-06', [-31.8, 18.55]],
  ['little-namaqua', 'Little Namaqua', '1652-04-06', [-29.67, 17.88]],
  ['chainouqua', 'Chainouqua', '1662-01-01', [-34.15, 19.02]],
  ['hessequa', 'Hessequa', '1662-01-01', [-34.23, 19.43]],
  ['gouriqua', 'Gouriqua', '1667-01-01', [-34.1, 21.7]],
  ['attaqua', 'Attaqua', '1668-01-01', [-34.0, 22.3]],
  ['outeniqua', 'Outeniqua', '1668-01-01', [-33.95, 22.9]],
  ['inqua', 'Inqua', '1689-01-01', [-33.2, 22.9]],
  ['gonaqua', 'Gonaqua', '1736-01-01', [-33.195, 27.12]],
  ['great-namaqua', 'Great Namaqua', '1741-01-01', [-27, 17]],
  ['koranna', 'Koranna', '1775-01-01', GRIQUATOWN],
  ['griqua', 'Griqua', '1803-01-01', GRIQUATOWN],
  ['griqua', 'Griqua', '1826-01-01', PHILIPPOLIS],
];

const NEW_POLITIES = new Set(FIRST_DAYS.map(([polity]) => polity));

const NEW_AREAS = AREAS.filter(({ polity }) => NEW_POLITIES.has(polity));

/** The new areas that the map draws on a day. */
const drawn = (date: string) =>
  NEW_AREAS.filter(
    ({ validFrom, validTo }) =>
      validFrom <= toDay(date) && toDay(date) < validTo!
  )
    .map(({ polity }) => polity)
    .toSorted((a, b) => a.localeCompare(b));

const rowsAt = ([latitude, longitude]: Position, date: string) =>
  chainOn({ latitude, longitude }, toDay(date), DATA);

describe('the Khoekhoe and northern areas', () => {
  // BND-10
  it.each(FIRST_DAYS)(
    'names %s on %s, then "Approximate area"',
    (_polity, name, date, place) => {
      expect(rowsAt(place, date)).toContainEqual({
        name,
        type: APPROXIMATE,
      });
    }
  );

  // BND-10: a shape that starts on a day is one of the Polity.
  it.each(FIRST_DAYS)('starts a shape of %s on %s', (polity, _name, date) => {
    expect(
      NEW_AREAS.filter(area => area.polity === polity).map(({ validFrom }) =>
        fromDay(validFrom)
      )
    ).toContain(date);
  });

  // BND-01
  it('draws no new area on 1652-04-05 and six on 1652-04-06', () => {
    expect(drawn('1652-04-05')).toEqual([]);
    expect(drawn('1652-04-06')).toEqual([
      'cochoqua',
      'gorachouqua',
      'goringhaikona',
      'goringhaiqua',
      'grigriqua',
      'little-namaqua',
    ]);
  });

  // BND-01
  it('ends the Cochoqua on 1713-01-01 and leaves Little Namaqua', () => {
    expect(drawn('1712-12-31')).toContain('cochoqua');
    expect(drawn('1713-01-01')).toEqual(['little-namaqua']);
  });

  // BND-01
  it('starts the Griqua of Philippolis on 1826-01-01', () => {
    expect(areasAt(PHILIPPOLIS, '1825-12-31')).not.toContain('griqua');
    expect(areasAt(PHILIPPOLIS, '1826-01-01')).toContain('griqua');
  });

  // BND-01
  it('draws four northern areas on 1847-12-16 and no area on 1847-12-17', () => {
    expect(drawn('1847-12-16')).toEqual([
      'great-namaqua',
      'griqua',
      'koranna',
      'little-namaqua',
    ]);
    expect(drawn('1847-12-17')).toEqual([]);
  });

  // MAP-07
  it('lists the colony, then the four Table Bay areas, at Cape Town on 1652-04-06', () => {
    expect(rowsAt(CAPE_TOWN, '1652-04-06')).toEqual([
      { name: 'VOC Cape', type: 'Colony' },
      { name: 'Cochoqua', type: APPROXIMATE },
      { name: 'Gorachouqua', type: APPROXIMATE },
      { name: 'Goringhaikona', type: APPROXIMATE },
      { name: 'Goringhaiqua', type: APPROXIMATE },
    ]);
  });

  // MAP-07
  it('lists the Griqua, then the Koranna, at Griquatown on 1840-01-01', () => {
    expect(rowsAt(GRIQUATOWN, '1840-01-01')).toEqual([
      { name: 'Griqua', type: APPROXIMATE },
      { name: 'Koranna', type: APPROXIMATE },
    ]);
  });

  // BND-10: the north of Great Namaqua is open, and the shape ends at 26° S.
  it('holds 27° S and not 25° S for Great Namaqua on 1750-01-01', () => {
    expect(rowsAt([-27, 17], '1750-01-01')).toEqual([
      { name: 'Great Namaqua', type: APPROXIMATE },
    ]);
    expect(at([-25, 17], '1750-01-01')).toEqual([]);
  });

  // BND-10: the Gorachouqua are at Table Mountain only sometimes, so the shape has two parts.
  it('gives the Gorachouqua a part at Table Mountain and a part north-east of the Tygerberg', () => {
    expect(areasAt([-33.95, 18.42], '1652-04-06')).toContain('gorachouqua');
    expect(areasAt([-33.73, 18.97], '1652-04-06')).toContain('gorachouqua');
    expect(areasAt([-33.6, 18.5], '1652-04-06')).not.toContain('gorachouqua');
  });

  // NFR-08
  it('has low confidence and a source row for each new shape', () => {
    const sources = new Set(DATA.sources.map(({ id }) => id));

    expect(NEW_AREAS).toHaveLength(17);
    expect(new Set(NEW_AREAS.map(({ confidence }) => confidence))).toEqual(
      new Set(['low'])
    );
    expect(
      [...new Set(NEW_AREAS.map(({ source }) => source))].toSorted((a, b) =>
        a.localeCompare(b)
      )
    ).toEqual(['stow-native-races', 'theal-history', 'theal-history-1795']);
    for (const { source } of NEW_AREAS) {
      expect(sources.has(source)).toBe(true);
    }
  });
});
