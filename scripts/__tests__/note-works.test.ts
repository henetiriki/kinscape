import { expect, it } from 'vitest';

import sources from '@ks/data/sources.json' with { type: 'json' };
import { readConfigs } from '@ks/scripts/map-shapes.mts';

/**
 * Each name that a note uses for a work, with the ids of the rows that it can mean (#1829 plan D6).
 * A shape passes if its `source` or its `cites` holds one of them. The id of each row of the layer
 * Polities is also a name. A row of another layer is credited by its layer.
 */
const NOTE_WORKS: Record<string, string[]> = {
  Bartholomew: ['bartholomew-1885'],
  'Basutoland Records': ['basutoland-records'],
  'Bergh 2010': ['bergh-white-farmers-2010'],
  Bird: ['bird-annals-of-natal'],
  'Blue Book of 1918': ['south-west-africa-natives-1918'],
  Boon: ['boon-orange-free-state-1885'],
  Borckenhagen: ['borckenhagen-oranjevrijstaat-1892'],
  Britannica: ['britannica-1911'],
  'Campbell 1815': ['campbell-travels-1815'],
  'Campbell 1822': ['campbell-travels-1822'],
  'Cape census 1891': ['cape-census-1891'],
  'Cape Gazette 1829': ['cape-gazette-1829'],
  'Cape Gazette 1837': ['cape-gazette-1837'],
  'Cape Gazette 1848': ['cape-gazette-1848'],
  'Cape Gazette 1903': ['cape-gazette-1903'],
  'Cape Gazette 1906': ['cape-gazette-1906'],
  'Cape Gazette 1907': ['cape-gazette-1907'],
  'Cape Gazette 1910': ['cape-gazette-1910'],
  Census: ['union-census-1918'],
  'Codex 1894': ['zar-codex-1894'],
  'Constitution Act': ['za-acts-1993-2009'],
  Cory: ['cory-rise'],
  Creswicke: ['creswicke-transvaal-war'],
  'Davison and Mahashe 2012': ['davison-mahashe-lobedu-2012'],
  Dower: ['dower-kokstad-1902'],
  Eybers: ['eybers-select-documents'],
  'Government Gazette': ['government-gazette-za'],
  'Government Notice': ['government-gazette-za'],
  Hansard: ['hansard-1895-05-03'],
  Henkel: ['henkel-kaffraria-1903'],
  Hertslet: ['hertslet-africa'],
  Junod: ['junod-life-of-a-tribe'],
  'Knight 2014': ['knight-shoshong-2014'],
  'Land Commission': ['natives-land-commission-1916'],
  Leutwein: ['leutwein-elf-jahre'],
  Livingstone: ['livingstone-missionary-travels'],
  'Mbenga 1996': ['mbenga-bakgatla-1996'],
  Moffat: ['moffat-missionary-labours'],
  'Natal Almanac': ['natal-almanac-1897'],
  'Natal Blue Book': ['natal-blue-books'],
  'Natal handbook': ['natal-handbook-1911'],
  'Native Affairs Commission': ['native-affairs-commission-1905'],
  Noble: ['noble-descriptive-handbook-1875'],
  'Proclamations 1902': ['orc-proclamations-1902'],
  'Proclamations issued in the Orange River Colony': ['orc-proclamations-1902'],
  'Sketch 1876': ['orange-free-state-sketch-1876'],
  'Statistical Register': ['cape-statistical-registers'],
  'Statutory Proclamations': ['transvaal-proclamations-1900-1902'],
  Stieler: ['stieler-1891'],
  Stow: ['stow-native-races'],
  Theal: [
    'theal-history',
    'theal-history-1795',
    'theal-history-1873',
    'basutoland-records',
  ],
  'Union Gazette': ['government-gazette-za'],
  Walker: ['walker-historical-atlas-1922'],
  'War Office': ['war-office-native-tribes'],
  'Year Book No. 6': ['union-year-book-6'],
  'Year Book No. 8': ['union-year-book-8'],
};

const names: Record<string, string[]> = {
  ...Object.fromEntries(
    sources.sources
      .filter(({ layer }) => layer === 'Polities')
      .map(({ id }) => [id, [id]])
  ),
  ...NOTE_WORKS,
};

/** A name is a whole word: "Bird" is not "Birdsong", and an id is not the start of a longer id. */
const wholeWord = (name: string): RegExp => {
  const escaped = name.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

  return new RegExp(`(?<![\\w-])${escaped}(?![\\w-])`);
};

const namesIn = (note: string): string[] =>
  Object.keys(names).filter(name => wholeWord(name).test(note));

const committed = readConfigs('.').flatMap(({ polity, shapes }) =>
  shapes.map(shape => ({
    ...shape,
    cites: shape.cites ?? [],
    label: `${polity}/${shape.from}`,
  }))
);

const ids = new Set(sources.sources.map(({ id }) => id));

/** Each shape whose note holds `name`. */
const naming = (name: string) =>
  committed.filter(({ note }) => namesIn(note ?? '').includes(name));

// NFR-08
it('maps each name to rows of data/sources.json', () => {
  expect(
    Object.entries(NOTE_WORKS).flatMap(([name, rows]) =>
      rows.filter(id => !ids.has(id)).map(id => `${name}: ${id}`)
    )
  ).toEqual([]);
});

// NFR-08
it('gives each shape the row of each work that its note names', () => {
  expect(
    committed.flatMap(({ cites, label, note, source }) =>
      namesIn(note ?? '')
        .filter(
          name => !names[name].some(id => [source, ...cites].includes(id))
        )
        .map(name => `${label}: ${name}`)
    )
  ).toEqual([]);
});

// NFR-08
it.each([
  ['Henkel', 10, 'henkel-kaffraria-1903'],
  ['Dower', 8, 'dower-kokstad-1902'],
  ['Native Affairs Commission', 17, 'native-affairs-commission-1905'],
])('has %s in %i notes, each with its row', (name, count, id) => {
  const shapes = naming(name);

  expect(shapes).toHaveLength(count);
  expect(shapes.filter(({ cites }) => !cites.includes(id))).toEqual([]);
});

// NFR-08
it('cites Walker for the shapes of cape-colony of 1829-04-17 and 1836-12-05, and Hansard for zululand of 1895-04-23', () => {
  expect(naming('Walker').map(({ label }) => label)).toEqual([
    'cape-colony/1829-04-17',
    'cape-colony/1836-12-05',
  ]);
  expect(naming('Hansard').map(({ label }) => label)).toEqual([
    'zululand/1895-04-23',
  ]);
  for (const { cites } of naming('Walker')) {
    expect(cites).toContain('walker-historical-atlas-1922');
  }
  for (const { cites } of naming('Hansard')) {
    expect(cites).toContain('hansard-1895-05-03');
  }
});
