import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Validity } from '@ks/lib/domain/validity/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { isCurrentOn } from '@ks/lib/domain/validity/validity.mts';
import { appCoast, appData, loadAppData } from '@ks/server/boundaries/app-data';

const LICENSED = [
  'natural-earth-admin-1-v4',
  'afrith-provinces-1910',
  'afrith-provinces-1994',
  'hdx-cod-ab-zaf',
  'theal-history',
  'theal-history-1795',
  'vmap0-rivers',
  'cory-rise',
];

describe('appData', () => {
  it('loads once and keeps the result', () => {
    expect(appData()).toBe(appData());
    expect(appData().boundaries).toHaveLength(668);
  });
});

describe('appCoast', () => {
  it('reads the coastline once and keeps the result', () => {
    expect(appCoast()).toBe(appCoast());
    expect(appCoast().length).toBeGreaterThan(0);
    expect(appCoast()[0][0]).toHaveLength(2);
  });
});

describe('loadAppData', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads the repo's data without errors", () => {
    const data = loadAppData();

    expect(data.polities).toHaveLength(121);
    expect(data.boundaries).toHaveLength(668);
    expect(data.names).toHaveLength(163);
    expect(data.types).toHaveLength(132);
    expect(data.parents).toHaveLength(93);
    expect(data.sources.length).toBeGreaterThan(0);
  });

  describe('types, parents and names on a day', () => {
    const { names, parents, types } = loadAppData();
    const on = <T extends Validity>(rows: T[], isoDate: string) =>
      rows.filter(row => isCurrentOn(row, toDay(isoDate)));

    // BND-01
    it('names the two colonies of 1900 as colonies with no parent', () => {
      const rows: [string, string[], string][] = [
        ['orange-river-colony', ['Orange River Colony'], '1900-05-24'],
        [
          'transvaal-colony',
          ['The Transvaal', 'Transvaal Colony'],
          '1900-09-01',
        ],
      ];

      for (const [id, labels, from] of rows) {
        expect(
          names.filter(({ polity }) => polity === id).map(row => row.name)
        ).toEqual(labels);
        expect(names.find(({ polity }) => polity === id)?.validFrom).toBe(
          toDay(from)
        );
        expect(names.findLast(({ polity }) => polity === id)?.validTo).toBe(
          toDay('1910-05-31')
        );
        expect(
          types
            .filter(({ polity }) => polity === id)
            .map(({ type, validFrom, validTo }) => [type, validFrom, validTo])
        ).toEqual([['colony', toDay(from), toDay('1910-05-31')]]);
        expect(parents.filter(({ child }) => child === id)).toEqual([]);
      }
    });

    // BND-03
    it('gives the Orange Free State South Africa as its parent in 1950', () => {
      const [row, ...rest] = on(
        parents.filter(({ child }) => child === 'orange-free-state'),
        '1950-01-01'
      );
      const [name] = on(
        names.filter(({ polity }) => polity === row.parent),
        '1950-01-01'
      );

      expect(rest).toEqual([]);
      expect(row.parent).toBe('south-africa');
      expect(name.name).toBe('Union of South Africa');
    });

    // BND-02
    it('renames South Africa on 31 May 1961', () => {
      const nameOn = (isoDate: string) =>
        on(
          names.filter(({ polity }) => polity === 'south-africa'),
          isoDate
        ).map(({ name }) => name);

      expect(nameOn('1961-05-30')).toEqual(['Union of South Africa']);
      expect(nameOn('1961-05-31')).toEqual(['Republic of South Africa']);
    });

    it('makes Swaziland a country on 6 September 1968', () => {
      const typeOn = (isoDate: string) =>
        on(
          types.filter(({ polity }) => polity === 'eswatini'),
          isoDate
        ).map(({ type }) => type);

      expect(typeOn('1968-09-05')).toEqual(['protectorate']);
      expect(typeOn('1968-09-06')).toEqual(['country']);
    });
  });

  // NFR-08, BND-06
  it.each(LICENSED)(
    'fails when the %s source has no licence or no check date',
    id => {
      const sources = loadAppData().sources;
      const root = mkdtempSync(join(tmpdir(), 'app-data-'));

      try {
        for (const field of ['licence', 'dateChecked']) {
          mkdirSync(join(root, 'data'), { recursive: true });
          writeFileSync(
            join(root, 'data', 'sources.json'),
            JSON.stringify({
              sources: sources.map(source =>
                source.id === id ? { ...source, [field]: undefined } : source
              ),
            })
          );
          vi.spyOn(process, 'cwd').mockReturnValue(root);

          expect(loadAppData).toThrow(/sources\[\d+\] is not a valid row/);
          vi.restoreAllMocks();
        }
      } finally {
        rmSync(root, { force: true, recursive: true });
      }
    }
  );

  it('throws when a data file is invalid', () => {
    const root = mkdtempSync(join(tmpdir(), 'app-data-'));

    try {
      mkdirSync(join(root, 'data'));
      writeFileSync(join(root, 'data', 'sources.json'), '{ nope');
      vi.spyOn(process, 'cwd').mockReturnValue(root);

      expect(loadAppData).toThrow(/Boundary data is invalid[^]*not valid JSON/);
    } finally {
      rmSync(root, { force: true, recursive: true });
    }
  });
});
