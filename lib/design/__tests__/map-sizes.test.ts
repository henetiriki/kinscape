import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { isMapFile, mapSizeProblems } from '@ks/lib/design/map-sizes.mts';
import { trackedFiles } from '@ks/scripts/__tests__/tracked';

const problems = (text: string) => mapSizeProblems('features/map/a.ts', text);

// NFR-05
describe('mapSizeProblems', () => {
  it('names the file and the line of a literal in a size key', () => {
    expect(
      problems("const a = {\n  paint: { 'line-width': 3 },\n};\n")
    ).toEqual([
      expect.stringMatching(/^features\/map\/a\.ts:2: 3 in "line-width"/),
    ]);
  });

  it('reads each zoom stop of a size value', () => {
    expect(
      problems(
        "const a = { 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1, 9, map.x.width] };"
      )
    ).toHaveLength(3);
  });

  it('reads the module const that the value names', () => {
    expect(
      problems("const SIZE = 22 / 24;\nconst a = { 'icon-size': SIZE };\n")
    ).toEqual([
      expect.stringMatching(/^features\/map\/a\.ts:1: 22 in "icon-size"/),
      expect.stringMatching(/:1: 24 in/),
    ]);
  });

  it.each([
    "const a = { 'line-width': map.border.width };",
    "const a = { 'circle-radius': ringRadius(map.selected) };",
    "const a = { 'text-size': ['interpolate', ['linear'], ['zoom'], map.a.zoom, map.a.size] };",
    "const a = { 'line-color': '#123456', 'line-cap': 'round' };",
    "const ring = (width: number) => width / 2;\nconst a = { 'circle-radius': ring };",
    'const a = { filter: 3 };',
  ])('passes %s', text => {
    expect(problems(text)).toEqual([]);
  });
});

describe('isMapFile', () => {
  it('accepts a .ts file of features/map outside tests', () => {
    expect(isMapFile('features/map/layers/pins.ts')).toBe(true);
    expect(isMapFile('features/map/style.ts')).toBe(true);
    expect(isMapFile('features/map/__tests__/layers.test.ts')).toBe(false);
    expect(isMapFile('features/map/components/A.tsx')).toBe(false);
    expect(isMapFile('features/people/a.ts')).toBe(false);
  });
});

// NFR-05
describe('features/map', () => {
  it('reads a map token for each size value', () => {
    const found = trackedFiles()
      .filter(isMapFile)
      .flatMap(file =>
        mapSizeProblems(file, readFileSync(join(process.cwd(), file), 'utf8'))
      );

    expect(found).toEqual([]);
  });
});
