import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  colour,
  layer,
  px,
  shadowOf,
} from '@ks/lib/design/__tests__/dtcg-fixtures';
import { tokenLiterals } from '@ks/lib/design/literals.mts';

const root = join(import.meta.dirname, '../../..');
const real = JSON.parse(
  readFileSync(join(root, 'design/kinscape.tokens.json'), 'utf8')
);

const ink = colour('#18211b').$value;
const brand = colour('#264f29').$value;

const tokens = {
  border: { hairline: px(1) },
  colour: { brand: colour('#264f29'), ink: colour('#18211b') },
  focus: { offset: px(2), width: px(2) },
  map: { sea: colour('#c9d5d2') },
  shadow: {
    modal: shadowOf(layer(10, 40, { ...ink, alpha: 0.3 })),
    thumb: shadowOf(layer(0, 0, brand, 1), layer(2, 6, { ...ink, alpha: 0.3 })),
  },
  space: { '8': px(8) },
};

const lines = (...rows: string[]) => `.a {\n${rows.join('\n')}\n}\n`;
const problems = (css: string) => tokenLiterals(css, tokens);

describe('a colour or shadow that equals a token of its group', () => {
  it.each([
    ['a hex colour', 'color: #18211b;'],
    ['a short hex colour in a background', 'background: #264F29;'],
    ['a colour function', 'border: 3px solid rgb(24 33 27 / 0.3);'],
    ['a map colour', 'fill: #c9d5d2;'],
    ['a shadow', 'box-shadow: 0 10px 40px rgb(24  33 27 / 0.3);'],
    [
      'a shadow with an uppercase hex',
      'box-shadow: 0 0 0 1px #264F29, 0 2px 6px rgb(24 33 27 / 0.3);',
    ],
  ])('fails for %s', (_name, row) => {
    expect(problems(lines(row))).toEqual([
      { line: 2, text: expect.stringContaining(row.split(':')[0]) },
    ]);
  });

  it('names the literal and a fix in the text', () => {
    expect(problems(lines('  color: #18211b;'))[0].text).toBe(
      'color: #18211b equals a token of its group: use var(--token)'
    );
  });

  it('gives a colour on a later line its own line', () => {
    expect(
      problems(lines('  background:', '    linear-gradient(', '      #18211b,'))
    ).toMatchObject([{ line: 4 }]);
  });

  it('gives a shadow the line it starts on', () => {
    expect(
      problems(
        lines('  box-shadow:', '    0 10px 40px', '    rgb(24 33 27 / 0.3);')
      )
    ).toMatchObject([{ line: 2 }]);
  });

  it('counts a literal in a rule after a selector with a colon', () => {
    expect(
      problems(
        '.a:hover {\n  color: #18211b;\n}\n.b[data-x] { fill: #c9d5d2; }'
      )
    ).toMatchObject([{ line: 2 }, { line: 4 }]);
  });

  it('fails on an outline colour beside a focus width', () => {
    expect(problems(lines('  outline: 2px solid #264f29;'))).toEqual([
      { line: 2, text: expect.stringContaining('#264f29') },
    ]);
  });
});

it('passes each literal when the token file has no group for it', () => {
  expect(tokenLiterals(lines('  color: #18211b;'), {})).toEqual([]);
});

describe('a form that the test skips', () => {
  it.each([
    ['a size, which the size check reads', 'gap: 8px;'],
    ['a colour of no token', 'color: #123456;'],
    ['a colour var', 'color: var(--ink);'],
    ['a colour in a var fallback', 'color: var(--ink, #18211b);'],
    ['a shadow of no token', 'box-shadow: 0 1px 2px #123456;'],
    ['a comment', 'color: var(--a); /* #18211b */'],
  ])('passes %s', (_name, row) => {
    expect(problems(lines(`  ${row}`))).toEqual([]);
  });

  it('passes a comment on its own lines', () => {
    expect(
      problems('/*\n  color: #18211b;\n*/\n.a { color: #123456; }')
    ).toEqual([]);
  });
});

describe('a local value', () => {
  it('passes a custom property with a listed reason', () => {
    expect(problems(lines('  --thumb: 28px; /* local: shape */'))).toEqual([]);
  });

  it('fails a shape off the 4px grid', () => {
    expect(problems(lines('  --thumb: 26px; /* local: shape */'))).toEqual([
      { line: 2, text: expect.stringContaining('--thumb is 26px') },
    ]);
  });

  it('fails a local value with no reason', () => {
    expect(problems(lines('  --thumb: 26px; /* local: */'))).toEqual([
      { line: 2, text: 'The local: comment has no reason' },
    ]);
  });

  it('fails a local value with the reason misc', () => {
    expect(problems(lines('  --thumb: 26px; /* local: misc */'))).toHaveLength(
      1
    );
  });

  it('fails a local comment on a line that is not a custom property', () => {
    expect(problems(lines('  width: auto; /* local: shape */'))).toEqual([
      { line: 2, text: 'The local: comment is not on a custom property' },
    ]);
  });
});

describe('the .module.css files of the repo', () => {
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
  const files = execFileSync('git', ['ls-files', '*.module.css'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);

  it('finds them', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it.each(files)('%s has no token literal', file => {
    expect(tokenLiterals(readFileSync(join(root, file), 'utf8'), real)).toEqual(
      []
    );
  });
});
