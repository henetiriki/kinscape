import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { trackedFiles } from '@ks/scripts/__tests__/tracked';

// The test builds the marker from parts, so this file does not match itself.
const MARKER = ['jscpd', ':ignore-start'].join('');

/** Each `path:line` where the marker has no text after ` -- `. */
const unexplained = (files: Record<string, string>): string[] =>
  Object.entries(files).flatMap(([path, text]) =>
    text
      .split('\n')
      .flatMap((line, index) =>
        line.includes(MARKER) &&
        !new RegExp(`${MARKER}\\s+--\\s+\\S`).test(line)
          ? [`${path}:${index + 1}`]
          : []
      )
  );

describe('unexplained', () => {
  it('flags a marker with no reason in a .ts sample', () => {
    expect(unexplained({ 'a.ts': `x\n// ${MARKER}\ny` })).toEqual(['a.ts:2']);
  });

  it('flags a marker with no reason in a .css sample', () => {
    expect(unexplained({ 'a.css': `/* ${MARKER} */` })).toEqual(['a.css:1']);
  });

  it('flags a marker with an empty reason', () => {
    expect(unexplained({ 'a.ts': `// ${MARKER} -- ` })).toEqual(['a.ts:1']);
  });

  it('accepts a marker with a reason', () => {
    expect(
      unexplained({
        'a.css': `/* ${MARKER} -- the two forms must match */`,
        'a.ts': `// ${MARKER} -- the two forms must match`,
      })
    ).toEqual([]);
  });
});

describe('the tracked source', () => {
  it('gives each marker a reason', () => {
    const files = Object.fromEntries(
      trackedFiles()
        .filter(
          path =>
            /\.(?:[cm]?[jt]sx?|css)$/.test(path) &&
            !path.startsWith('design/canvas/')
        )
        .map(path => [path, readFileSync(path, 'utf8')])
    );

    expect(Object.keys(files)).toContain('app/@map/actions.ts');
    expect(unexplained(files)).toEqual([]);
  });
});
