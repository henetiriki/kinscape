import { describe, expect, it } from 'vitest';

import {
  configOf,
  configShapesOf,
  DATA,
  holds,
  noteOf,
  shapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  DOUGLAS,
  HUMANSDORP,
  PONDO_COAST_1,
  PONDO_COAST_2,
  RONDEBOSCH,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { asDay, fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';

const FREE_STATE = ['orange-free-state-republic', 'bloemfontein-district'];

/** The shape of a Polity on a date. */
const shapeOn = (polity: string, date: string) =>
  shapesOf(polity).find(
    ({ validFrom, validTo }) =>
      validFrom <= toDay(date) && (validTo === null || toDay(date) < validTo)
  );

/** The type rows of a Polity, as the days that each spans. */
const typeSpans = (polity: string) =>
  DATA.types
    .filter(row => row.polity === polity)
    .map(({ type, validFrom, validTo }) => [
      type,
      fromDay(validFrom),
      validTo === null ? null : fromDay(validTo),
    ]);

describe('the small corrections of the sweep', () => {
  // BND-01
  it('keeps Albania outside the Free State and Bloemfontein from 1866-04-03 to 1871-10-26', () => {
    for (const polity of FREE_STATE) {
      expect(holds(polity, DOUGLAS, '1855-09-30'), polity).toBe(true);
      for (const date of ['1866-04-03', '1869-02-12', '1871-10-26']) {
        expect(holds(polity, DOUGLAS, date), `${polity} ${date}`).toBe(false);
      }
    }
  });

  // BND-02
  it('holds the Mpondo coast in `mpondo` on 1866-01-01 and in `cape-colony` on 1900-01-01', () => {
    for (const point of [PONDO_COAST_1, PONDO_COAST_2]) {
      expect(holds('mpondo', point, '1866-01-01')).toBe(true);
      expect(holds('cape-colony', point, '1900-01-01')).toBe(true);
    }
  });

  // BND-01
  it('draws the Table Valley on 1658-12-31 and the Liesbeek hedge from 1659-01-01', () => {
    expect(holds('cape-colony', RONDEBOSCH, '1658-12-31')).toBe(false);
    expect(holds('cape-colony', RONDEBOSCH, '1659-01-01')).toBe(true);
    expect(configOf('cape-colony', '1659-01-01')).toMatchObject({
      precision: 'year',
      startKind: 'event',
    });
    expect(noteOf('cape-colony', '1659-01-01')).toContain(
      'The date is only the year'
    );
  });

  // BND-01
  it('moves the Zitzikama out of Swellendam on 1804-10-04', () => {
    expect(holds('swellendam-district', HUMANSDORP, '1804-10-03')).toBe(true);
    expect(holds('swellendam-district', HUMANSDORP, '1804-10-04')).toBe(false);
    for (const polity of ['swellendam-district', 'graaff-reinet-district']) {
      expect(configOf(polity, '1804-10-04')).toMatchObject({
        confidence: 'low',
        precision: 'day',
        startKind: 'event',
      });
      expect(noteOf(polity, '1804-10-04')).toContain(
        'not before 4 October 1804'
      );
      expect(noteOf(polity, '1804-10-04')).not.toContain(
        'The date is only the month'
      );
    }
  });

  // BND-01
  it.each([
    ['griqua', '1826-01-01', 'year'],
    ['potchefstroom-district', '1845-01-01', 'year'],
    ['bloemfontein-district', '1855-10-01', 'month'],
  ])(
    'gives %s on %s the precision %s, and says so',
    (polity, from, precision) => {
      expect(configOf(polity, from).precision).toBe(precision);
      expect(noteOf(polity, from)).toContain(
        `The date is only the ${precision}`
      );
    }
  );

  // BND-01
  it.each([
    ['griqua', '1847-12-17', '1826-01-01'],
    ['little-namaqua', '1847-12-17', '1652-04-06'],
    ['graaff-reinet-district', '1960-01-01', '1910-05-31'],
  ])(
    'has no version of %s on %s, and the shape of %s runs through it',
    (polity, day, from) => {
      const before = asDay(toDay(day) - 1);

      expect(configShapesOf([polity]).map(shape => shape.from)).not.toContain(
        day
      );
      expect(
        shapesOf(polity).map(({ validFrom }) => fromDay(validFrom))
      ).not.toContain(day);
      expect(shapeOn(polity, fromDay(before))).toBe(shapeOn(polity, day));
      expect(shapeOn(polity, day)?.validFrom).toBe(toDay(from));
    }
  );

  // BND-05
  it('gives `little-namaqua` one shape, from Stow, and cites Theal', () => {
    const [shape, ...rest] = configShapesOf(['little-namaqua']);

    expect(rest).toEqual([]);
    expect(shape?.source).toBe('stow-native-races');
    expect(shape?.cites).toContain('theal-history-1795');
  });

  // BND-10
  it('gives Durban and Smithfield one type row, and Harrismith two', () => {
    expect(typeSpans('durban-district')).toEqual([
      ['district', '1840-01-01', null],
    ]);
    expect(typeSpans('smithfield-district')).toEqual([
      ['district', '1848-03-22', '2022-04-01'],
    ]);
    expect(typeSpans('harrismith-district')).toEqual([
      ['district', '1848-09-01', '1854-09-13'],
      ['district', '1856-10-01', '2022-04-01'],
    ]);
  });

  // BND-11
  it('draws the line of the Cape district of 2022-04-01 dashed', () => {
    expect(shapeOn('cape-district', '2022-04-01')?.confidence).toBe('low');
  });
});
