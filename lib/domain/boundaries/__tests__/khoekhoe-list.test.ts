import { describe, expect, it } from 'vitest';

import type { Position } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  AREAS,
  areasAt,
  CAPE_TOWN,
  dayBefore,
  drawnOf,
  GRIQUATOWN,
  noteOf,
  PEDDIE,
  positionOf,
  rowsAt,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  DITHAKONG,
  OBIQUA_MOUNTAINS,
  TAUNG,
  VICTORIA_WEST,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

type Row = {
  changedStart: boolean;
  /** Not set when the end is as on `main`. */
  end?: string;
  /** Null when the next shape starts on the end day. */
  endKind?: null | string;
  first: string;
  place: Position;
  polity: string;
  precision: 'day' | 'year';
  startKind: string;
  /** A day-precision start with an end that is only the year. */
  yearEnd: boolean;
};

const TABLE_BAY = positionOf(CAPE_TOWN);
const HESSEQUA: Position = [-34.23, 19.43];

/** The rows of the Spec table of M4.8.7. */
const ROWS: Row[] = [
  {
    changedStart: false,
    end: '1673-01-01',
    endKind: 'record',
    first: '1652-04-06',
    place: TABLE_BAY,
    polity: 'goringhaikona',
    precision: 'day',
    startKind: 'inferred',
    yearEnd: true,
  },
  {
    changedStart: false,
    end: '1702-01-01',
    endKind: 'record',
    first: '1652-04-06',
    place: [-33.93, 18.86],
    polity: 'goringhaiqua',
    precision: 'day',
    startKind: 'inferred',
    yearEnd: true,
  },
  {
    changedStart: false,
    end: '1679-01-01',
    endKind: 'event',
    first: '1652-04-06',
    place: [-33.73, 18.97],
    polity: 'gorachouqua',
    precision: 'day',
    startKind: 'inferred',
    yearEnd: true,
  },
  {
    changedStart: false,
    end: '1702-01-01',
    endKind: 'record',
    first: '1652-04-06',
    place: [-33.46, 18.73],
    polity: 'cochoqua',
    precision: 'day',
    startKind: 'inferred',
    yearEnd: true,
  },
  {
    changedStart: false,
    end: '1714-01-01',
    endKind: 'record',
    first: '1652-04-06',
    place: [-31.8, 18.55],
    polity: 'grigriqua',
    precision: 'day',
    startKind: 'inferred',
    yearEnd: true,
  },
  {
    changedStart: false,
    first: '1652-04-06',
    place: [-29.67, 17.88],
    polity: 'little-namaqua',
    precision: 'day',
    startKind: 'inferred',
    yearEnd: false,
  },
  {
    changedStart: true,
    end: '1794-01-01',
    endKind: 'record',
    first: '1652-04-06',
    place: [-34.15, 19.02],
    polity: 'chainouqua',
    precision: 'day',
    startKind: 'inferred',
    yearEnd: true,
  },
  {
    changedStart: true,
    end: '1794-01-01',
    endKind: 'record',
    first: '1661-01-01',
    place: HESSEQUA,
    polity: 'hessequa',
    precision: 'year',
    startKind: 'record',
    yearEnd: false,
  },
  {
    changedStart: false,
    end: '1690-01-01',
    endKind: 'record',
    first: '1667-01-01',
    place: [-34.1, 21.7],
    polity: 'gouriqua',
    precision: 'year',
    startKind: 'record',
    yearEnd: false,
  },
  {
    changedStart: false,
    end: '1694-01-01',
    endKind: 'record',
    first: '1668-01-01',
    place: [-34.0, 22.3],
    polity: 'attaqua',
    precision: 'year',
    startKind: 'record',
    yearEnd: false,
  },
  {
    changedStart: false,
    end: '1690-01-01',
    endKind: 'record',
    first: '1668-01-01',
    place: [-33.95, 22.9],
    polity: 'outeniqua',
    precision: 'year',
    startKind: 'record',
    yearEnd: false,
  },
  {
    changedStart: true,
    end: '1702-01-01',
    endKind: 'record',
    first: '1671-01-01',
    place: positionOf(OBIQUA_MOUNTAINS),
    polity: 'obiqua',
    precision: 'year',
    startKind: 'record',
    yearEnd: false,
  },
  {
    changedStart: true,
    end: '1775-01-01',
    endKind: null,
    first: '1679-01-01',
    place: positionOf(VICTORIA_WEST),
    polity: 'koranna',
    precision: 'year',
    startKind: 'event',
    yearEnd: false,
  },
  {
    changedStart: false,
    first: '1775-01-01',
    place: GRIQUATOWN,
    polity: 'koranna',
    precision: 'year',
    startKind: 'event',
    yearEnd: false,
  },
  {
    changedStart: false,
    end: '1690-01-01',
    endKind: 'record',
    first: '1689-01-01',
    place: [-33.2, 22.9],
    polity: 'inqua',
    precision: 'year',
    startKind: 'record',
    yearEnd: false,
  },
  {
    changedStart: false,
    end: '1775-01-01',
    endKind: 'inferred',
    first: '1736-01-01',
    place: PEDDIE,
    polity: 'gonaqua',
    precision: 'year',
    startKind: 'record',
    yearEnd: false,
  },
  {
    changedStart: false,
    first: '1741-01-01',
    place: [-27, 17],
    polity: 'great-namaqua',
    precision: 'year',
    startKind: 'event',
    yearEnd: false,
  },
  {
    changedStart: true,
    end: '1791-01-01',
    endKind: 'inferred',
    first: '1775-01-01',
    place: positionOf(TAUNG),
    polity: 'rolong',
    precision: 'year',
    startKind: 'record',
    yearEnd: false,
  },
  {
    changedStart: true,
    end: '1836-01-01',
    endKind: null,
    first: '1785-01-01',
    place: positionOf(DITHAKONG),
    polity: 'tlhaping',
    precision: 'year',
    startKind: 'record',
    yearEnd: false,
  },
  {
    changedStart: false,
    first: '1803-01-01',
    place: GRIQUATOWN,
    polity: 'griqua',
    precision: 'year',
    startKind: 'event',
    yearEnd: false,
  },
];

const APPROXIMATE = 'Approximate area';

const versionOf = ({ first, polity }: Row) =>
  AREAS.find(
    area => area.polity === polity && area.validFrom === toDay(first)
  )!;

const CHANGED_ENDS = ROWS.filter(({ end }) => end !== undefined);

describe('the Khoekhoe areas of the list of M4.8.6', () => {
  // BND-01
  it.each(ROWS.filter(({ changedStart }) => changedStart))(
    'draws the $polity area on $first and not the day before',
    ({ first, place, polity }) => {
      expect(areasAt(place, dayBefore(first))).not.toContain(polity);
      expect(areasAt(place, first)).toContain(polity);
    }
  );

  // BND-01
  it.each(CHANGED_ENDS)(
    'draws the $polity area the day before $end and not on it',
    ({ end, place, polity }) => {
      expect(areasAt(place, dayBefore(end!))).toContain(polity);
      // The Gonaqua end on the day that the Gqunukhwebe start, so only the Polity differs.
      expect(areasAt(place, end!)).not.toContain(polity);
    }
  );

  // BND-10
  it('holds Victoria West, Taung, Dithakong and the Obiqua mountains in the new shapes', () => {
    const [victoria, taung, dithakong, obiqua] = [
      VICTORIA_WEST,
      TAUNG,
      DITHAKONG,
      OBIQUA_MOUNTAINS,
    ].map(positionOf);

    expect(areasAt(victoria!, '1679-01-01')).toContain('koranna');
    expect(areasAt(taung!, '1775-01-01')).toContain('rolong');
    expect(areasAt(taung!, '1790-12-31')).toContain('rolong');
    expect(areasAt(dithakong!, '1785-01-01')).toContain('tlhaping');
    expect(areasAt(dithakong!, '1835-12-31')).toContain('tlhaping');
    expect(areasAt(obiqua!, '1671-01-01')).toContain('obiqua');
  });

  // BND-10
  it('draws no Barolong area on 1800-01-01', () => {
    expect(drawnOf(AREAS, '1800-01-01')).not.toContain('rolong');
  });

  // BND-10
  it('gives Peddie to the Gonaqua on 1774-12-31 and to the Gqunukhwebe on 1775-01-01', () => {
    expect(areasAt(PEDDIE, '1774-12-31')).toContain('gonaqua');
    expect(areasAt(PEDDIE, '1774-12-31')).not.toContain('gqunukhwebe');
    expect(areasAt(PEDDIE, '1775-01-01')).toContain('gqunukhwebe');
    expect(areasAt(PEDDIE, '1775-01-01')).not.toContain('gonaqua');
  });

  // BND-01
  it.each(ROWS)(
    'holds the days, the kinds and low confidence of $polity on $first',
    row => {
      const version = versionOf(row);

      expect(version.confidence).toBe('low');
      expect(version.startKind).toBe(row.startKind);

      if (row.end !== undefined) {
        expect(version.validTo).toBe(toDay(row.end));
        expect(version.endKind).toBe(row.endKind);
      }
    }
  );

  // BND-10
  it('names the Griqua "Bastaards (Griqua)" until 1813-01-01, then "Griqua"', () => {
    expect(rowsAt(GRIQUATOWN, '1812-12-31')).toContainEqual({
      name: 'Bastaards (Griqua)',
      type: APPROXIMATE,
    });
    expect(rowsAt(GRIQUATOWN, '1813-01-01')).toContainEqual({
      name: 'Griqua',
      type: APPROXIMATE,
    });
  });

  // BND-10
  it('names the Obiqua on 1671-01-01', () => {
    expect(rowsAt(positionOf(OBIQUA_MOUNTAINS), '1671-01-01')).toContainEqual({
      name: 'Obiqua',
      type: APPROXIMATE,
    });
  });

  // BND-01
  it.each(ROWS)(
    'gives the note of $polity on $first its pages, its start and its end',
    row => {
      const note = noteOf(row.polity, row.first);

      expect(note).not.toContain('433');
      expect(note).toMatch(/\bpp?\. \d/);
      expect(note).toMatch(/lived there|arrived|formed|first record/);

      if (row.precision === 'year') {
        expect(note).toContain('The date is only the year.');
      }

      if (row.yearEnd) {
        expect(note).toContain('The end is only the year.');
      }

      if (row.end !== undefined) {
        expect(note).toMatch(
          /last record|left |starts on the day that this shape ends|area ends on/
        );
      }
    }
  );

  // BND-10
  it('says in the note of the Obiqua that they were a San group', () => {
    expect(noteOf('obiqua', '1671-01-01')).toContain('San group');
  });

  // BND-10
  it('says in the note of the Griqua of 1803 that the words of the place are those of 1813', () => {
    expect(noteOf('griqua', '1803-01-01')).toContain(
      'The words of the place are those of 1813'
    );
  });
});
