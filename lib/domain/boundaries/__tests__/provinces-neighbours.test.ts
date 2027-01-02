import { describe, expect, it } from 'vitest';

import { DATA } from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { isCurrentOn } from '@ks/lib/domain/validity/validity.mts';

const FILES = ['1910', '1994', 'today'];

/** The versions of the three files from 1910, for one Polity, in date order. */
const versionsOf = (polity: string) =>
  DATA.boundaries
    .filter(
      version =>
        version.polity === polity &&
        FILES.some(name => version.file.endsWith(`/${name}.geojson`))
    )
    .toSorted((a, b) => a.validFrom - b.validFrom);

/** The first day, the last day, the confidence, the start kind and the source of each version. */
const summary = (polity: string) =>
  versionsOf(polity).map(
    ({ confidence, source, startKind, validFrom, validTo }) => ({
      confidence,
      from: validFrom,
      source,
      startKind,
      to: validTo,
    })
  );

const UNION = toDay('1910-05-31');
const FIRST = toDay('1994-04-27');
const TWELFTH = toDay('2006-03-01');
const SIXTEENTH = toDay('2009-04-03');

describe('provinces and neighbours from 1910 (M4.8.17)', () => {
  // BND-01
  it.each(['lesotho', 'eswatini'])(
    'gives %s one version from 1910-05-31, with no end, high confidence and an inferred start',
    polity => {
      expect(summary(polity)).toEqual([
        {
          confidence: 'high',
          from: UNION,
          source: 'natural-earth-admin-1',
          startKind: 'inferred',
          to: null,
        },
      ]);
    }
  );

  // BND-01
  it.each(['free-state', 'western-cape'])(
    'gives %s one version from 1994-04-27, with no end, high confidence and an event start',
    polity => {
      expect(summary(polity)).toEqual([
        {
          confidence: 'high',
          from: FIRST,
          source: 'natural-earth-admin-1',
          startKind: 'event',
          to: null,
        },
      ]);
    }
  );

  // BND-01
  it.each([
    'eastern-cape',
    'kwazulu-natal',
    'limpopo',
    'mpumalanga',
    'northern-cape',
  ])(
    'gives %s two versions, from 1994-04-27 and from 2006-03-01, with high confidence and an event start',
    polity => {
      expect(
        summary(polity).map(({ confidence, from, startKind, to }) => [
          confidence,
          from,
          startKind,
          to,
        ])
      ).toEqual([
        ['high', FIRST, 'event', TWELFTH],
        ['high', TWELFTH, 'event', null],
      ]);
    }
  );

  // BND-01
  it.each(['gauteng', 'north-west'])(
    'gives %s a version from 1994-04-27, 2006-03-01 and 2009-04-03, and only the one of 2006 has low confidence',
    polity => {
      expect(
        summary(polity).map(({ confidence, from }) => [confidence, from])
      ).toEqual([
        ['high', FIRST],
        ['low', TWELFTH],
        ['high', SIXTEENTH],
      ]);
    }
  );

  // BND-01
  it('holds 27 versions in the three files', () => {
    expect(
      DATA.boundaries.filter(({ file }) =>
        FILES.some(name => file.endsWith(`/${name}.geojson`))
      )
    ).toHaveLength(27);
  });

  // BND-03
  it('gives eSwatini one name row and one type row that cover 1910-05-31, and none that starts on that day', () => {
    for (const rows of [DATA.names, DATA.types]) {
      const own = rows.filter(({ polity }) => polity === 'eswatini');

      expect(own.filter(row => isCurrentOn(row, UNION))).toHaveLength(1);
      expect(own.filter(({ validFrom }) => validFrom === UNION)).toEqual([]);
    }
  });
});
