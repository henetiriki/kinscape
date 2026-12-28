import { describe, expect, it } from 'vitest';

import { linesWhere, readAll } from '@ks/scripts/__tests__/tracked';
import { trackedFiles } from '@ks/scripts/tracked-files.mts';

// The test builds the marker from parts, so this file does not match itself.
const MARKER = ['jscpd', ':ignore'].join('');

/** Each `path:line` that holds a jscpd ignore comment, with a reason or without one. */
const marked = (files: Record<string, string>): string[] =>
  linesWhere(files, line => line.includes(MARKER));

describe('marked', () => {
  it('flags a start marker in a .ts sample', () => {
    expect(marked({ 'a.ts': `x\n// ${MARKER}-start\ny` })).toEqual(['a.ts:2']);
  });

  it('flags a start marker in a .css sample', () => {
    expect(marked({ 'a.css': `/* ${MARKER}-start */` })).toEqual(['a.css:1']);
  });

  it('flags a marker with a reason', () => {
    expect(
      marked({
        'a.css': `/* ${MARKER}-start -- the two forms must match */`,
        'a.ts': `// ${MARKER}-start -- the two forms must match`,
      })
    ).toEqual(['a.css:1', 'a.ts:1']);
  });

  it('flags an end marker', () => {
    expect(marked({ 'a.ts': `// ${MARKER}-end` })).toEqual(['a.ts:1']);
  });

  it('flags a start marker in a board sample', () => {
    expect(marked({ 'a.dc.html': `<!-- ${MARKER}-start -->` })).toEqual([
      'a.dc.html:1',
    ]);
  });

  it('accepts text with no marker', () => {
    expect(marked({ 'a.ts': 'const copy = 1;' })).toEqual([]);
  });
});

describe('the tracked source', () => {
  it('holds no marker', () => {
    const files = readAll(
      trackedFiles().filter(
        path =>
          /\.(?:[cm]?[jt]sx?|css|html)$/.test(path) &&
          !path.startsWith('design/canvas/project/ds/') &&
          !path.startsWith('design/source/')
      )
    );

    expect(Object.keys(files)).toContain('app/@map/actions.ts');
    expect(Object.keys(files)).toContain(
      'design/canvas/project/board-helpers.js'
    );
    expect(Object.keys(files)).toContain('design/canvas/project/Map.dc.html');
    expect(marked(files)).toEqual([]);
  });
});
