import { describe, expect, it } from 'vitest';

import { DATA } from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

const startsOn = (date: string) =>
  DATA.boundaries.filter(({ validFrom }) => validFrom === toDay(date));

const endsOn = (date: string) =>
  DATA.boundaries.filter(({ validTo }) => validTo === toDay(date));

const kindOfStart = (polity: string, date: string) =>
  startsOn(date).find(version => version.polity === polity)?.startKind;

const kindOfEnd = (polity: string, date: string) =>
  endsOn(date).find(version => version.polity === polity)?.endKind;

const KHOEKHOE = [
  'attaqua',
  'chainouqua',
  'cochoqua',
  'gorachouqua',
  'goringhaikona',
  'goringhaiqua',
  'gouriqua',
  'grigriqua',
  'hessequa',
  'inqua',
  'outeniqua',
];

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
    const goesOn = (polity: string, validTo: number) =>
      DATA.boundaries.some(
        other => other.polity === polity && other.validFrom === validTo
      );
    const wrong = DATA.boundaries.filter(
      ({ endKind, polity, validTo }) =>
        validTo !== null && (endKind === null) !== goesOn(polity, validTo)
    );

    expect(wrong).toEqual([]);
  });

  // BND-01
  it('calls the 1713-01-01 end of the 11 Khoekhoe areas a record', () => {
    const kinds = KHOEKHOE.map(polity => kindOfEnd(polity, '1713-01-01'));

    expect(kinds).toEqual(KHOEKHOE.map(() => 'record'));
  });

  // BND-01
  it('calls the start and the end of the Gonaqua a record', () => {
    expect(kindOfStart('gonaqua', '1736-01-01')).toBe('record');
    expect(kindOfEnd('gonaqua', '1752-01-01')).toBe('record');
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
  it('calls the 7 starts of 1836-01-01 inferred', () => {
    const versions = startsOn('1836-01-01');

    expect(versions).toHaveLength(7);
    expect(versions.map(({ startKind }) => startKind)).toEqual(
      versions.map(() => 'inferred')
    );
  });

  // BND-01
  it('calls the 40 ends of 1910-05-31 of the African areas inferred', () => {
    const inferred = endsOn('1910-05-31').filter(
      ({ endKind }) => endKind === 'inferred'
    );

    expect(inferred).toHaveLength(40);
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
  it('gives the 9 province versions of 2009-04-03 two events and seven inferred days', () => {
    const versions = startsOn('2009-04-03').filter(({ level }) =>
      ['polity', 'province'].includes(level)
    );
    const byKind = (kind: string) =>
      versions
        .filter(({ startKind }) => startKind === kind)
        .map(({ polity }) => polity)
        .toSorted();

    expect(byKind('event')).toEqual(['gauteng', 'north-west']);
    expect(byKind('inferred')).toHaveLength(7);
    expect(versions).toHaveLength(9);
  });
});
