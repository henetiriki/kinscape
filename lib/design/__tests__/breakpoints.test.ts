import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  isQueryFile,
  isStyleFile,
  mediaProblems,
  queriesOf,
  queryStringProblems,
  withQueries,
} from '@ks/lib/design/breakpoints.mts';
import { withSteps } from '@ks/lib/design/scales.mts';
import { trackedFiles } from '@ks/scripts/__tests__/tracked';

const px = (value: number) => ({ unit: 'px', value });

const tokens = {
  breakpoint: {
    $extensions: {
      kinscape: {
        queries: {
          phone:
            '(max-width: {breakpoint.phone-width}), (max-height: {breakpoint.phone-height})',
        },
      },
    },
    'phone-height': { $type: 'dimension', $value: px(499.98) },
    'phone-width': { $type: 'dimension', $value: px(639.98) },
  },
};

const PHONE = '(max-width: 639.98px), (max-height: 499.98px)';
const queries = { phone: PHONE };

// NFR-05
describe('queriesOf', () => {
  it('resolves each reference in a named query', () => {
    expect(queriesOf(tokens)).toEqual(queries);
  });

  it('follows a changed width', () => {
    const wider = structuredClone(tokens);

    wider.breakpoint['phone-width'].$value = px(600);

    expect(queriesOf(wider).phone).toBe(
      '(max-width: 600px), (max-height: 499.98px)'
    );
  });

  it('gives no query when the file names none', () => {
    expect(queriesOf({})).toEqual({});
    expect(queriesOf({ breakpoint: {} })).toEqual({});
  });
});

// NFR-05
describe('mediaProblems', () => {
  const problems = (text: string, list = queries) =>
    mediaProblems('a.module.css', text, list);

  it('accepts a marked condition that matches the list', () => {
    expect(
      problems(`@media ${PHONE} /* breakpoint: phone */ {\n  .a { x: y; }\n}`)
    ).toEqual([]);
  });

  it('ignores a media query on neither width nor height', () => {
    expect(
      problems('@media (hover: hover) {\n}\n@media (prefers-reduced-motion) {}')
    ).toEqual([]);
  });

  it('names the file and the line of an unmarked width', () => {
    expect(problems('.a { x: y; }\n\n@media (max-width: 700px) {\n}')).toEqual([
      'a.module.css:3: @media on a width or height has no `/* breakpoint: name */` marker',
    ]);
  });

  it('names an unmarked min-width, the desktop side of a query', () => {
    expect(problems('@media (min-width: 640.02px) {\n}')).toEqual([
      'a.module.css:1: @media on a width or height has no `/* breakpoint: name */` marker',
    ]);
  });

  it('names an unknown marker', () => {
    expect(problems(`@media ${PHONE} /* breakpoint: tablet */ {\n}`)).toEqual([
      'a.module.css:1: unknown breakpoint marker "tablet"',
    ]);
  });

  it('names a marker that is a key of Object.prototype', () => {
    expect(
      problems(`@media ${PHONE} /* breakpoint: constructor */ {\n}`)
    ).toEqual(['a.module.css:1: unknown breakpoint marker "constructor"']);
  });

  it('names the file of a stale condition', () => {
    expect(
      problems('@media (max-width: 600px) /* breakpoint: phone */ {\n}')
    ).toEqual([
      `a.module.css:1: the condition of breakpoint "phone" is not "${PHONE}"`,
    ]);
  });
});

// NFR-05
describe('withQueries', () => {
  it('rewrites only the condition of a marked @media', () => {
    const before = [
      '@media (max-width: 600px) /* breakpoint: phone */ {',
      '  .a { width: 600px; }',
      '}',
      '@media (hover: hover) {',
      '}',
    ].join('\n');

    expect(withQueries(before, queries)).toBe(
      [
        `@media ${PHONE} /* breakpoint: phone */ {`,
        '  .a { width: 600px; }',
        '}',
        '@media (hover: hover) {',
        '}',
      ].join('\n')
    );
  });

  it('leaves a file with no marker as it is', () => {
    expect(withQueries('.a { x: y; }', queries)).toBe('.a { x: y; }');
  });

  it('throws on an unknown marker and names it', () => {
    expect(() =>
      withQueries(
        '@media (max-width: 1px) /* breakpoint: tablet */ {\n}',
        queries
      )
    ).toThrow('unknown breakpoint marker "tablet"');
  });

  it('throws on a marker that is a key of Object.prototype', () => {
    expect(() =>
      withQueries(
        '@media (max-width: 1px) /* breakpoint: constructor */ {\n}',
        queries
      )
    ).toThrow('unknown breakpoint marker "constructor"');
  });
});

describe('isStyleFile', () => {
  it('accepts a .module.css file and app/globals.css only', () => {
    expect(isStyleFile('app/a.module.css')).toBe(true);
    expect(isStyleFile('app/globals.css')).toBe(true);
    expect(isStyleFile('app/tokens.css')).toBe(false);
    expect(isStyleFile('lib/globals.css')).toBe(false);
  });
});

describe('isQueryFile', () => {
  it('accepts a .ts or .tsx file outside tests, e2e and the generated tokens', () => {
    expect(isQueryFile('lib/a.ts')).toBe(true);
    expect(isQueryFile('app/A.tsx')).toBe(true);
    expect(isQueryFile('lib/__tests__/a.test.ts')).toBe(false);
    expect(isQueryFile('app/A.test.tsx')).toBe(false);
    expect(isQueryFile('e2e/a.spec.ts')).toBe(false);
    expect(isQueryFile('design/tokens.generated.ts')).toBe(false);
    expect(isQueryFile('app/a.css')).toBe(false);
  });
});

describe('queryStringProblems', () => {
  const problems = (text: string) => queryStringProblems('a.ts', text);

  it.each([
    "window.matchMedia('(max-width: 639.98px)');",
    'window.matchMedia(`(min-height: 40rem)`);',
    'const q = `(max-width: ${w}px) and (min-width: 700px)`;',
    "const q = '(400px <= width <= 700px)';",
  ])('names the file and the line of %s', text => {
    expect(problems(`\n${text}`)).toEqual([
      expect.stringMatching(/^a\.ts:2: .*hand-typed/),
    ]);
  });

  it.each([
    'window.matchMedia(PHONE);',
    "const q = '(prefers-reduced-motion: reduce)';",
    'const q = `(max-width: ${PHONE_WIDTH}px)`;',
    "const label = 'width: 700px';",
  ])('passes %s', text => {
    expect(problems(text)).toEqual([]);
  });
});

// NFR-05
describe('the tracked TS', () => {
  it('has no hand-typed width or height in a media query string', () => {
    const found = trackedFiles()
      .filter(isQueryFile)
      .flatMap(file =>
        queryStringProblems(
          file,
          readFileSync(join(process.cwd(), file), 'utf8')
        )
      );

    expect(found).toEqual([]);
  });
});

// NFR-05
describe('the tracked CSS', () => {
  it('marks each width or height @media with the list condition', () => {
    const root = process.cwd();
    const list = queriesOf(
      withSteps(
        JSON.parse(
          readFileSync(join(root, 'design/kinscape.tokens.json'), 'utf8')
        )
      )
    );
    const found = trackedFiles()
      .filter(isStyleFile)
      .flatMap(file =>
        mediaProblems(file, readFileSync(join(root, file), 'utf8'), list)
      );

    expect(found).toEqual([]);
  });
});
