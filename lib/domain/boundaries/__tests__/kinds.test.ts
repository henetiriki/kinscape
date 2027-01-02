import { describe, expect, it } from 'vitest';

import { DATA } from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import { goesOn, startsOf, toDay } from '@ks/lib/domain/boundaries/model.mts';

const startsOn = (date: string) =>
  DATA.boundaries.filter(({ validFrom }) => validFrom === toDay(date));

const endsOn = (date: string) =>
  DATA.boundaries.filter(({ validTo }) => validTo === toDay(date));

const kindOfStart = (polity: string, date: string) =>
  startsOn(date).find(version => version.polity === polity)?.startKind;

const kindOfEnd = (polity: string, date: string) =>
  endsOn(date).find(version => version.polity === polity)?.endKind;

/** The end day of each of the 11 Khoekhoe areas that M4.8.7 ends on its own evidence. */
const KHOEKHOE = [
  ['attaqua', '1694-01-01'],
  ['chainouqua', '1794-01-01'],
  ['cochoqua', '1702-01-01'],
  ['gorachouqua', '1679-01-01'],
  ['goringhaikona', '1673-01-01'],
  ['goringhaiqua', '1702-01-01'],
  ['gouriqua', '1690-01-01'],
  ['grigriqua', '1714-01-01'],
  ['hessequa', '1794-01-01'],
  ['inqua', '1690-01-01'],
  ['outeniqua', '1690-01-01'],
] as const;

describe('start kinds and end kinds of the committed data', () => {
  // BND-01
  it('gives every version a start kind', () => {
    expect(DATA.boundaries.length).toBeGreaterThan(0);
    expect(
      DATA.boundaries.filter(({ startKind }) => startKind === undefined)
    ).toEqual([]);
  });

  // BND-01
  it('gives an open version no end kind', () => {
    const open = DATA.boundaries.filter(({ validTo }) => validTo === null);

    expect(open.length).toBeGreaterThan(0);
    expect(open.filter(({ endKind }) => endKind !== null)).toEqual([]);
  });

  // BND-01
  it('gives an end kind only to an end where the Polity stops', () => {
    const starts = startsOf(DATA.boundaries);
    const wrong = DATA.boundaries.filter(
      ({ endKind, polity, validTo }) =>
        validTo !== null &&
        (endKind === null) !== goesOn(starts, polity, validTo)
    );

    expect(wrong).toEqual([]);
  });

  // BND-01
  it('calls the end of each Khoekhoe area a record, and that of the Gorachouqua an event', () => {
    const kinds = KHOEKHOE.map(([polity, date]) => kindOfEnd(polity, date));

    expect(kinds).toEqual(
      KHOEKHOE.map(([polity]) =>
        polity === 'gorachouqua' ? 'event' : 'record'
      )
    );
  });

  // BND-01
  it('calls the start of the Gonaqua a record and its end inferred', () => {
    expect(kindOfStart('gonaqua', '1736-01-01')).toBe('record');
    expect(kindOfEnd('gonaqua', '1775-01-01')).toBe('inferred');
  });

  // BND-01
  it.each([
    ['gcaleka', '1750-01-01'],
    ['thembu', '1752-01-01'],
    ['mpondo', '1752-01-01'],
    ['ngqika', '1775-01-01'],
  ])('calls the start of %s on %s a record', (polity, date) => {
    expect(kindOfStart(polity, date)).toBe('record');
  });

  // BND-01
  it('calls 1 of the 4 starts of 1836-01-01 inferred, the Tlhaping and the Tlokwa records and the Taung an event', () => {
    const versions = startsOn('1836-01-01');
    const others = versions.filter(({ startKind }) => startKind !== 'inferred');

    expect(versions).toHaveLength(4);
    expect(others.map(({ polity }) => polity).toSorted()).toEqual([
      'taung',
      'tlhaping',
      'tlokwa',
    ]);
    expect(kindOfStart('tlhaping', '1836-01-01')).toBe('record');
    expect(kindOfStart('tlokwa', '1836-01-01')).toBe('record');
    expect(kindOfStart('taung', '1836-01-01')).toBe('event');
  });

  // BND-01
  it('calls the 40 ends of 1910-05-31 of the African areas inferred', () => {
    const areas = endsOn('1910-05-31').filter(({ level }) => level === 'area');

    expect(areas).toHaveLength(40);
    expect(areas.map(({ endKind }) => endKind)).toEqual(
      areas.map(() => 'inferred')
    );
  });

  // BND-01
  it.each([
    ['cape-colony', '1652-04-06'],
    ['cape-colony', '1745-08-31'],
    ['griqualand-west', '1871-10-27'],
    ['cape-of-good-hope', '1910-05-31'],
  ])('calls the start of %s on %s an event', (polity, date) => {
    expect(kindOfStart(polity, date)).toBe('event');
  });

  // BND-01
  it('gives the 2 province versions of 2009-04-03 the start kind event', () => {
    const versions = startsOn('2009-04-03').filter(
      ({ level }) => level === 'polity'
    );

    expect(
      versions.map(({ polity, startKind }) => [polity, startKind]).toSorted()
    ).toEqual([
      ['gauteng', 'event'],
      ['north-west', 'event'],
    ]);
  });

  // BND-01
  it('gives Lesotho and eSwatini one start on 1910-05-31, and it is inferred', () => {
    const versions = startsOn('1910-05-31').filter(({ polity }) =>
      ['eswatini', 'lesotho'].includes(polity)
    );

    expect(
      versions.map(({ polity, startKind }) => [polity, startKind]).toSorted()
    ).toEqual([
      ['eswatini', 'inferred'],
      ['lesotho', 'inferred'],
    ]);
  });
});
