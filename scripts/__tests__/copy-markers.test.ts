import { describe, expect, it } from 'vitest';

import {
  linesWhere,
  readAll,
  trackedFiles,
} from '@ks/scripts/__tests__/tracked';

// The test builds the marker from parts, so this file does not match itself.
const MARKER = ['jscpd', ':ignore-start'].join('');

/** Each `path:line` where the marker has no text after ` -- `. The end of a CSS or JSX comment is no text. */
const unexplained = (files: Record<string, string>): string[] =>
  linesWhere(
    files,
    line =>
      line.includes(MARKER) &&
      !new RegExp(`${MARKER}\\s+--\\s+(?!\\*/)\\S`).test(line)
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

  it('flags a marker with an empty reason in a .css sample', () => {
    expect(unexplained({ 'a.css': `/* ${MARKER} -- */` })).toEqual(['a.css:1']);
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
    const files = readAll(
      trackedFiles().filter(
        path =>
          /\.(?:[cm]?[jt]sx?|css)$/.test(path) &&
          !path.startsWith('design/canvas/')
      )
    );

    expect(Object.keys(files)).toContain('app/@map/actions.ts');
    expect(unexplained(files)).toEqual([]);
  });
});
