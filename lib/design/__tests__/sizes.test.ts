import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  colour,
  layer,
  num,
  press,
  px,
  shadowOf,
  weight,
} from '@ks/lib/design/__tests__/dtcg-fixtures';
import { foreignLocalReads, localProblems } from '@ks/lib/design/local.mts';
import {
  boardSizeProblems,
  isSizeFile,
  offTokenProblems,
  sizesIn,
} from '@ks/lib/design/sizes.mts';
import { trackedFiles } from '@ks/scripts/__tests__/tracked';

const root = join(import.meta.dirname, '../../..');
const real = JSON.parse(
  readFileSync(join(root, 'design/kinscape.tokens.json'), 'utf8')
);

const tokens = {
  border: { hairline: px(1) },
  breakpoint: { 'phone-width': px(639.98) },
  colour: { brand: colour('#264f29') },
  focus: { offset: px(2), width: px(2) },
  map: {
    'hero-shade': { opacity: num(0.28) },
    pin: { 'fuzzy-opacity': num(0.6) },
    route: { width: num(1.5) },
  },
  motion: { press: press(120), 'press-offset': px(1) },
  radius: { link: px(2) },
  shadow: {
    modal: shadowOf(layer(10, 40, { ...colour('#18211b').$value, alpha: 0.3 })),
  },
  size: { chip: px(36) },
  space: { '8': px(8) },
  type: {
    caption: {
      line: px(18),
      size: px(12.5),
      tracking: num(0.1),
      weight: weight(600),
    },
  },
  z: { furniture: num(1) },
};

const lines = (...rows: string[]) => `.a {\n${rows.join('\n')}\n}\n`;
const css = (...rows: string[]) => lines(...rows);
const tsx = (style: string) =>
  `export const A = () => (\n  <div style={${style}} />\n);\n`;

/** The sizes that fail the check: equal to a token, or off the tokens and not a local value. */
const off = (file: string, text: string) =>
  sizesIn(file, text, tokens).filter(
    size => !size.token && (size.names.length > 0 || !size.local)
  );

describe('an off-token size in a .module.css file', () => {
  it('names the file, line, property and value', () => {
    expect(off('a.module.css', css('  gap: 7px;'))).toEqual([
      {
        file: 'a.module.css',
        line: 2,
        local: false,
        names: [],
        property: 'gap',
        token: false,
        value: '7px',
      },
    ]);
  });

  it('reads app/globals.css the same way', () => {
    expect(off('app/globals.css', css('  gap: 7px;'))).toMatchObject([
      { file: 'app/globals.css', line: 2, property: 'gap', value: '7px' },
    ]);
  });

  it('gives each part of a multi-line value its own line', () => {
    expect(
      off('a.module.css', css('  padding:', '    7px', '    9px;')).map(
        size => size.line
      )
    ).toEqual([3, 4]);
  });

  it.each([
    ['opacity', 'opacity: 0.5;', 'opacity', '0.5'],
    // NFR-05
    ['a stroke opacity', 'stroke-opacity: 0.5;', 'stroke-opacity', '0.5'],
    ['a fill opacity', 'fill-opacity: 0.3;', 'fill-opacity', '0.3'],
    ['a border width', 'border-width: 3px;', 'border-width', '3px'],
    ['a border shorthand', 'border: 3px solid red;', 'border', '3px'],
    ['a side border', 'border-top: 3px solid red;', 'border-top', '3px'],
    [
      'a transform offset',
      'transform: translate(7px, 0) rotate(45deg) scale(1.5);',
      'transform',
      '7px',
    ],
    ['a translate offset', 'transform: translateY(-7px);', 'transform', '-7px'],
    ['a font size', 'font-size: 17px;', 'font-size', '17px'],
    ['a line height', 'line-height: 1.4;', 'line-height', '1.4'],
    ['a letter spacing', 'letter-spacing: 0.3em;', 'letter-spacing', '0.3em'],
    ['a font weight', 'font-weight: 650;', 'font-weight', '650'],
    ['a min width', 'min-width: 77px;', 'min-width', '77px'],
    ['a radius', 'border-radius: 5px;', 'border-radius', '5px'],
    ['a z-index', 'z-index: 2;', 'z-index', '2'],
    ['an outline width', 'outline-width: 3px;', 'outline-width', '3px'],
    ['an outline offset', 'outline-offset: 5px;', 'outline-offset', '5px'],
    ['a duration', 'transition: opacity 0.3s;', 'transition', '0.3s'],
    ['an animation', 'animation: spin 700ms linear;', 'animation', '700ms'],
    ['a shadow length', 'box-shadow: 0 1px 3px #123456;', 'box-shadow', '1px'],
    ['a text shadow', 'text-shadow: 0 1px #123456;', 'text-shadow', '1px'],
    ['a custom property', '--thumb: 26px;', '--thumb', '26px'],
    ['a calc with no var', 'width: calc(100% - 37px);', 'width', '37px'],
  ])('fails for %s', (_name, row, property, value) => {
    expect(off('a.module.css', css(`  ${row}`))[0]).toMatchObject({
      property,
      value,
    });
  });

  it('reads a media length with the property @media', () => {
    expect(
      off('a.module.css', '@media (max-width: 700px) {\n  .a { gap: 0; }\n}')
    ).toMatchObject([{ line: 1, property: '@media', value: '700px' }]);
  });

  it('reads the lengths of a media range on a later line', () => {
    expect(
      off(
        'a.module.css',
        '@media (min-width: 600px)\n  and (max-width: 800px) {\n}'
      ).map(size => [size.line, size.value])
    ).toEqual([
      [1, '600px'],
      [2, '800px'],
    ]);
  });

  it('reads only the lengths of translate in a transform', () => {
    expect(
      off('a.module.css', css('  transform: rotate(45deg) scale(1.5);'))
    ).toEqual([]);
  });

  it('skips a comment', () => {
    expect(off('a.module.css', css('  /* gap: 7px; */'))).toEqual([]);
  });
});

describe('a property with no group', () => {
  it('fails on any length', () => {
    expect(off('a.module.css', css('  text-indent: 7px;'))).toMatchObject([
      { line: 2, property: 'text-indent', value: '7px' },
    ]);
  });

  it('reads the weight, size and line of a font shorthand', () => {
    expect(
      off('a.module.css', css('  font: 650 14px/1.2 sans-serif;')).map(size => [
        size.property,
        size.value,
      ])
    ).toEqual([
      ['font-weight', '650'],
      ['font-size', '14px'],
      ['line-height', '1.2'],
    ]);
  });

  // NFR-06
  it.each(['normal', 'bold', 'bolder', 'lighter'])(
    'fails the keyword weight %s in CSS and in a style prop',
    word => {
      expect(
        off('a.module.css', css(`  font-weight: ${word};`)).map(size => [
          size.property,
          size.value,
        ])
      ).toEqual([['font-weight', word]]);
      expect(
        off('A.tsx', tsx(`{ fontWeight: '${word}' }`)).map(size => [
          size.property,
          size.value,
        ])
      ).toEqual([['font-weight', word]]);
    }
  );

  // NFR-06
  it.each(['inherit', 'initial', 'unset', 'revert', 'revert-layer'])(
    'passes the wide keyword %s as a weight',
    word => {
      expect(off('a.module.css', css(`  font-weight: ${word};`))).toEqual([]);
    }
  );

  // NFR-06
  it.each(['bold', 'bolder', 'lighter'])(
    'fails %s before the size of a font shorthand as a weight',
    word => {
      expect(
        off('a.module.css', css(`  font: ${word} 14px/1.2 sans-serif;`)).map(
          size => [size.property, size.value]
        )
      ).toEqual([
        ['font-weight', word],
        ['font-size', '14px'],
        ['line-height', '1.2'],
      ]);
    }
  );

  // NFR-06
  it('passes normal before the size of a font shorthand', () => {
    expect(
      off('a.module.css', css('  font: normal var(--s) var(--font-body);'))
    ).toEqual([]);
    expect(
      off('a.module.css', css('  font: italic normal 14px sans-serif;')).map(
        size => size.property
      )
    ).toEqual(['font-size']);
  });

  it('passes a font shorthand with a keyword and vars', () => {
    expect(off('a.module.css', css('  font: inherit;'))).toEqual([]);
    expect(
      off('a.module.css', css('  font: var(--w) var(--a) var(--font-body);'))
    ).toEqual([]);
  });

  it('reads the length after a var() weight as the size', () => {
    expect(
      off('a.module.css', css('  font: var(--w) 13px var(--font-body);')).map(
        size => [size.property, size.value]
      )
    ).toEqual([['font-size', '13px']]);
  });

  it('reads the function after a var() weight as the size', () => {
    expect(
      off(
        'a.module.css',
        css('  font: var(--w) calc(var(--a) * 1px + 9px) var(--font-body);')
      ).map(size => [size.property, size.value])
    ).toEqual([['font-size', '9px']]);
  });

  it('reads a nested function as one word of a font shorthand', () => {
    expect(
      off(
        'a.module.css',
        css('  font: calc(max(var(--a), 12px) * 2)/1.4 Inter;')
      ).map(size => [size.property, size.value])
    ).toEqual([
      ['font-size', '12px'],
      ['line-height', '1.4'],
    ]);
  });

  it('reads stroke-width as a unitless number', () => {
    expect(off('a.module.css', css('  stroke-width: 7;'))).toMatchObject([
      { property: 'stroke-width', value: '7' },
    ]);
    expect(off('a.module.css', css('  stroke-width: 6;'))).toHaveLength(1);
  });

  it('reads text-decoration-thickness and text-underline-offset', () => {
    expect(
      off(
        'a.module.css',
        css(
          '  text-decoration-thickness: 5px;',
          '  text-underline-offset: 3px;'
        )
      ).map(size => size.property)
    ).toEqual(['text-decoration-thickness', 'text-underline-offset']);
  });

  it('fails on a calc that multiplies a number by a unit', () => {
    expect(off('a.module.css', css('  gap: calc(7 * 1px);'))).toMatchObject([
      { value: '7px' },
    ]);
    expect(off('a.module.css', css('  gap: calc(7 * 1rem);'))).toMatchObject([
      { value: '7rem' },
    ]);
  });

  it('fails on a calc with a negative factor, or a factor after the unit', () => {
    expect(off('a.module.css', css('  gap: calc(-7 * 1px);'))).toMatchObject([
      { value: '7px' },
    ]);
    expect(off('a.module.css', css('  gap: calc(1px * 7);'))).toMatchObject([
      { value: '7px' },
    ]);
    expect(
      off('a.module.css', css('  border-width: calc(1px * 7);'))
    ).toMatchObject([{ value: '7px' }]);
  });

  it('reads the length before a unit multiplier that has no number', () => {
    expect(off('a.module.css', css('  gap: calc(2em * 1px);'))).toMatchObject([
      { value: '2em' },
    ]);
  });

  it('reads the second value of a nested translate', () => {
    expect(
      off('a.module.css', css('  transform: translate(calc(100% - 50%), 7px);'))
    ).toMatchObject([{ value: '7px' }]);
  });

  it('reads a calc multiplication in a board', () => {
    expect(
      boardSizeProblems('b.html', [
        { style: 'gap: calc(7 * 1px)', tag: 'div' },
      ] as never)
    ).toHaveLength(1);
  });
});

describe('a JSX size prop', () => {
  const jsx = (body: string) =>
    `const N = [20, 24];\nexport const A = () => (\n  ${body}\n);\n`;

  it.each([
    ['a number', '<Icon size={20} />', 'size', '20px'],
    ['a string', "<Icon size='20' />", 'size', '20px'],
    ['a px string', "<svg width='20px' />", 'width', '20px'],
    ['a conditional', '<Icon size={wide ? 28 : 20} />', 'size', '28px'],
    ['iconSize', '<Modal iconSize={18} />', 'iconSize', '18px'],
  ])('fails for %s', (_name, body, property, value) => {
    expect(off('a.tsx', jsx(body))[0]).toMatchObject({
      line: 3,
      property,
      value,
    });
  });

  it('names the line of the const literal that an element access reads', () => {
    expect(off('a.tsx', jsx('<Icon size={N[0]} />')).map(s => s.line)).toEqual([
      1, 1,
    ]);
  });

  it('reads each literal of a conditional and of a mapped const', () => {
    expect(off('a.tsx', jsx('<Icon size={wide ? 28 : 20} />'))).toHaveLength(2);
    expect(
      off(
        'a.tsx',
        'const F = [["a", [168, 140]]];\nexport const A = () => F.map(([l, widths]) => <X widths={widths} />);\n'
      ).map(size => [size.line, size.value])
    ).toEqual([
      [1, '168px'],
      [1, '140px'],
    ]);
  });

  it('fails a literal that equals a size token, because a prop cannot read a var()', () => {
    expect(off('a.tsx', jsx("<svg width='36' />"))).toMatchObject([
      { property: 'width', token: false, value: '36px' },
    ]);
  });

  it('reads an element in another attribute of an element with children', () => {
    expect(
      off(
        'a.tsx',
        'export const A = () => (<Panel icon={<Icon size={20} />}>Text</Panel>);\n'
      ).map(size => size.value)
    ).toEqual(['20px']);
  });

  it('reads a const through a property access', () => {
    expect(
      off(
        'a.tsx',
        'const SIZES = { m: 20 };\nexport const A = () => <Icon size={SIZES.m} />;\n'
      ).map(size => size.value)
    ).toEqual(['20px']);
  });

  it('names one size once when two props read the same const', () => {
    expect(
      off(
        'a.tsx',
        'const W = [168];\nexport const A = () => (<><X widths={W} /><X widths={W} /></>);\n'
      )
    ).toHaveLength(1);
  });

  it('reads a mapped const through a skipped element', () => {
    expect(
      off(
        'a.tsx',
        'const F = [["a", [168]]];\nexport const A = () => F.map(([, widths]) => <X widths={widths} />);\n'
      ).map(size => size.value)
    ).toEqual(['168px']);
  });

  it('passes a const that a pattern or no value declares, and an empty prop', () => {
    expect(
      off(
        'a.tsx',
        'declare const D: number[];\nconst { E } = { E: [20] };\nexport const A = () => (<><X size={D} /><X size={E} /><X size={} /></>);\n'
      )
    ).toEqual([]);
  });

  it('passes a step name, a share, an inner svg and a lower-case tag', () => {
    expect(off('a.tsx', jsx("<Icon size='m' />"))).toEqual([]);
    expect(off('a.tsx', jsx("<Icon width='50%' />"))).toEqual([]);
    expect(off('a.tsx', jsx('<svg><rect width={20} /></svg>'))).toEqual([]);
    expect(off('a.tsx', jsx('<img width={20} />'))).toEqual([]);
    expect(off('a.tsx', jsx('<svg strokeWidth={2} />'))).toEqual([]);
  });
});

// NFR-05, NFR-06
describe('a timer delay in a .tsx file', () => {
  const timer = (body: string) =>
    `const NOTICE = 4000;\nexport const A = () => {\n  ${body}\n};\n`;

  it.each([
    ['setTimeout(fn, 4000)', 'setTimeout', '4000ms'],
    ['setInterval(fn, 250)', 'setInterval', '250ms'],
    ['setTimeout(fn, NOTICE)', 'setTimeout', '4000ms'],
  ])('fails for %s, with the file and the line', (body, property, value) => {
    expect(off('a.tsx', timer(body))).toEqual([
      {
        file: 'a.tsx',
        line: body.includes('NOTICE') ? 1 : 3,
        local: false,
        names: [],
        property,
        token: false,
        value,
      },
    ]);
  });

  it.each([
    ['setTimeout(fn, 4 * 1000)', ['4ms', '1000ms']],
    ['setTimeout(fn, NOTICE * 2)', ['4000ms', '2ms']],
    ['setTimeout(fn, delay ?? 4000)', ['4000ms']],
    ['const delay = 5000;\n  setTimeout(fn, delay);', ['5000ms']],
    [
      'const config = { delay: 3000 };\n  setTimeout(fn, config.delay);',
      ['3000ms'],
    ],
  ])('fails for an expression or a local const in %s', (body, values) => {
    expect(off('a.tsx', timer(body)).map(size => size.value)).toEqual(values);
  });

  it('passes a delay that reads motionMs, and a name with no literal behind it', () => {
    expect(off('a.tsx', timer('setTimeout(fn, motionMs.read * 2);'))).toEqual(
      []
    );
    expect(
      off(
        'a.tsx',
        timer('const { a } = x;\n  let b;\n  setTimeout(fn, a + b);')
      )
    ).toEqual([]);
    expect(
      off('a.tsx', timer('const loop = loop + 0;\n  setTimeout(fn, loop);'))
    ).toEqual([]);
  });

  it.each([
    ['setTimeout(fn, motionMs.read + 500);', ['500ms']],
    ['setTimeout(fn, motionMs.read / 2);', ['2ms']],
    ["setTimeout(fn, motionMs['read'] * 2 + 7);", ['7ms']],
    [
      'const config = { delay: 300, other: 7 };\n  setTimeout(fn, config.delay);',
      ['300ms'],
    ],
    [
      'const delay = 300;\n  const config = { delay, other: 7 };\n  setTimeout(fn, config.delay);',
      ['300ms'],
    ],
    [
      "const config = { 'delay': 300, other: 7 };\n  setTimeout(fn, config.delay);",
      ['300ms'],
    ],
    [
      'const base = { delay: 300 };\n  const config = { ...base };\n  setTimeout(fn, config.delay);',
      ['300ms'],
    ],
  ])('fails only the delay literal in %s', (body, values) => {
    expect(off('a.tsx', timer(body)).map(size => size.value)).toEqual(values);
  });

  // NFR-05
  it('ends a cycle of two objects that read each other', () => {
    expect(
      off(
        'a.tsx',
        timer(
          'const a = { delay: b.delay + 4 };\n  const b = { delay: a.delay };\n  setTimeout(fn, a.delay);'
        )
      ).map(size => size.value)
    ).toEqual(['4ms']);
  });

  it('reads a member of a call result as the call and its literals', () => {
    expect(
      off('a.tsx', timer('setTimeout(fn, get().delay + 5);')).map(
        size => size.value
      )
    ).toEqual(['5ms']);
  });

  it('passes a factor of a motionMs read and a member that config lacks', () => {
    expect(
      off('a.tsx', timer("setTimeout(fn, 2 * motionMs['read']);"))
    ).toEqual([]);
    expect(
      off(
        'a.tsx',
        timer('const config = { other: 7 };\n  setTimeout(fn, config.delay);')
      )
    ).toEqual([]);
  });

  it('fails in a file with no size prop', () => {
    expect(off('a.tsx', timer('setTimeout(fn, 4000);'))).toHaveLength(1);
  });

  it('passes a zero delay, a delay with no literal and a call with no delay', () => {
    expect(off('a.tsx', timer('setTimeout(fn, 0);'))).toEqual([]);
    expect(off('a.tsx', timer('setTimeout(fn, motionMs.read);'))).toEqual([]);
    expect(off('a.tsx', timer('setTimeout(fn);'))).toEqual([]);
  });
});

describe('a size that passes', () => {
  it.each([
    ['zero', 'margin: 0;'],
    ['zero with a unit', 'margin: 0px;'],
    ['a percent', 'width: 33%;'],
    ['an fr', '--col: 1fr;'],
    ['a keyword', 'width: auto;'],
    ['100vw', 'width: 100vw;'],
    ['100vh', 'height: 100vh;'],
    ['100dvh', 'height: 100dvh;'],
    ['a unit multiplier', 'width: calc(var(--n) * 1px);'],
    ['a var', 'gap: var(--space-gap-xs);'],
    ['a 1px beside a star', 'width: calc(1px * var(--n));'],
    ['a unitless factor', 'margin: calc(-1 * var(--n) * 1px);'],
    ['a unitless divisor', 'width: calc(var(--n) / 2);'],
    ['a unitless factor of a z-index', 'z-index: calc(-1 * var(--n));'],
    ['the step of round', 'padding-block: round(up, var(--n) / 2, 1px);'],
    ['a shadow token', 'box-shadow: 0 10px 40px rgb(24  33 27 / 0.3);'],
    ['an easing function', 'transition: opacity 0 cubic-bezier(0.2, 0, 0, 1);'],
    ['an angle', 'transform: rotate(45deg);'],
    ['a colour function', 'border: 0 solid rgb(24 33 27 / 0.2);'],
    ['a property of no size', 'aspect-ratio: 1.5;'],
    ['a digit in an identifier', 'grid-area: x-8;'],
    ['a custom property of a var', '--a: var(--b);'],
    ['a custom property of a keyword', '--a: auto;'],
    ['a custom property with no unit', '--n: 7;'],
  ])('passes %s', (_name, row) => {
    expect(off('a.module.css', css(`  ${row}`))).toEqual([]);
  });

  // NFR-05, NFR-06
  it.each([
    ['a px literal beside a var', 'width: calc(100% - var(--a) - 37px);'],
    [
      'a literal next to a unit multiplier',
      'width: calc(var(--a) * 1px + 37px);',
    ],
    [
      'a literal next to a round step',
      'padding: round(up, var(--a), 1px) 37px;',
    ],
  ])('fails a hidden literal: %s', (_name, row) => {
    expect(off('a.module.css', css(`  ${row}`))).toMatchObject([
      { value: '37px' },
    ]);
  });

  // NFR-05, NFR-06
  it('names the 1rem space token that a 16px padding size equals', () => {
    const inRem = {
      space: {
        '400': { $type: 'dimension', $value: { unit: 'rem', value: 1 } },
      },
    };
    const sizes = sizesIn('a.module.css', css('  padding: 16px;'), inRem);

    expect(sizes).toMatchObject([
      { names: ['--space-400'], token: false, value: '16px' },
    ]);
    expect(
      sizesIn('a.module.css', css('  padding: 15px;'), inRem)
    ).toMatchObject([{ names: [], token: false }]);
  });

  it('passes a media length that equals a breakpoint token', () => {
    expect(off('a.module.css', '@media (max-width: 639.98px) {\n}')).toEqual(
      []
    );
  });
});

const problems = (file: string, text: string) =>
  offTokenProblems(sizesIn(file, text, tokens));

// NFR-05, NFR-06
describe('a size that equals a token', () => {
  it.each([
    ['a space token', 'gap: 8px;', 'gap: 8px', 'var(--space-8)'],
    ['a size token', 'height: 36px;', 'height: 36px', 'var(--size-chip)'],
    [
      'a radius token',
      'border-radius: 2px;',
      'border-radius: 2px',
      'var(--radius-link)',
    ],
    [
      'a font size token',
      'font-size: 12.5px;',
      'font-size: 12.5px',
      'var(--type-caption-size)',
    ],
    [
      'a line height token',
      'line-height: 18px;',
      'line-height: 18px',
      'var(--type-caption-line)',
    ],
    [
      'a weight token',
      'font-weight: 600;',
      'font-weight: 600',
      'var(--type-caption-weight)',
    ],
    ['a z token', 'z-index: 1;', 'z-index: 1', 'var(--z-furniture)'],
    [
      'a border token',
      'border: 1px solid red;',
      'border: 1px',
      'var(--border-hairline)',
    ],
    [
      'a focus width in a border',
      'border-bottom-width: 2px;',
      'border-bottom-width: 2px',
      'var(--focus-width)',
    ],
    [
      'a map opacity',
      'opacity: 0.28;',
      'opacity: 0.28',
      'var(--map-hero-shade-opacity)',
    ],
    [
      'a motion offset in a transform',
      'transform: translateY(-1px);',
      'transform: -1px',
      'var(--motion-press-offset)',
    ],
    [
      'a motion offset in translate',
      'translate: -1px 0;',
      'translate: -1px',
      'var(--motion-press-offset)',
    ],
    [
      'a duration token',
      'transition: opacity 120ms ease-out;',
      'transition: 120ms',
      'var(--motion-press)',
    ],
  ])('fails %s and names the token', (_name, row, size, name) => {
    expect(problems('a.module.css', css(`  ${row}`))).toEqual([
      `a.module.css:2: ${size} equals a token: use ${name}`,
    ]);
  });

  it.each([
    ['opacity', 'opacity: 0.6;', 'opacity: 0.6'],
    ['stroke-width', 'stroke-width: 1.5;', 'stroke-width: 1.5'],
  ])(
    'does not name a map token that app/tokens.css does not write (%s)',
    (_name, row, size) => {
      expect(problems('a.module.css', css(`  ${row}`))).toEqual([
        `a.module.css:2: ${size} is off the tokens: use a token (a spacing value takes one) or make it a local value with /* local: <reason> */`,
      ]);
    }
  );

  it('names each token of the group with that value', () => {
    expect(problems('a.module.css', css('  outline-offset: 2px;'))).toEqual([
      'a.module.css:2: outline-offset: 2px equals a token: use var(--focus-offset) or var(--focus-width)',
    ]);
  });

  it('fails a style literal that equals a token', () => {
    expect(problems('A.tsx', tsx('{ gap: 8 }'))).toEqual([
      'A.tsx:2: gap: 8px equals a token: use var(--space-8)',
    ]);
  });

  it('passes a unitless factor in a calc() of a z-index', () => {
    expect(
      sizesIn(
        'a.module.css',
        css('  z-index: calc(-1 * var(--z-furniture));'),
        tokens
      )
    ).toEqual([]);
  });

  it('reads the var() of a font shorthand as its size and the length after the / as its line', () => {
    expect(
      problems('a.module.css', css('  font: 600 var(--s)/22px Inter;'))
    ).toEqual([
      'a.module.css:2: font-weight: 600 equals a token: use var(--type-caption-weight)',
      'a.module.css:2: line-height: 22px is off the tokens: use a token (a spacing value takes one) or make it a local value with /* local: <reason> */',
    ]);
  });
});

describe('a name that a size prop and a timer delay read', () => {
  it('resolves a const of the nearest block for both', () => {
    const text = [
      'export const A = () => {',
      '  const reach = 7;',
      '  setTimeout(go, reach);',
      '  return <Icon size={reach} />;',
      '};',
      '',
    ].join('\n');

    expect(off('A.tsx', text).map(size => size.value)).toEqual(
      expect.arrayContaining(['7px', '7ms'])
    );
  });
});

describe('a local value', () => {
  it.each(['shape', 'nudge', 'drawing'])(
    'passes a size with the reason %s',
    reason => {
      expect(
        off('a.module.css', css(`  --a: 7px; /* local: ${reason} */`))
      ).toEqual([]);
    }
  );

  it('keeps a size that has no reason', () => {
    expect(off('a.module.css', css('  --a: 7px; /* local: */'))).toHaveLength(
      1
    );
  });

  it('keeps a size with the reason misc', () => {
    expect(
      off('a.module.css', css('  --a: 7px; /* local: misc */'))
    ).toHaveLength(1);
  });

  it('keeps a size on a line that is not a custom property', () => {
    expect(
      off('a.module.css', css('  gap: 7px; /* local: shape */'))
    ).toHaveLength(1);
  });

  it('marks the size as local', () => {
    const sizes = sizesIn(
      'a.module.css',
      css('  --a: 7px; /* local: shape */'),
      tokens
    );

    expect(sizes).toMatchObject([{ local: true, token: false }]);
  });

  it('keeps a size in a style prop, whatever the comment', () => {
    expect(
      off('A.tsx', tsx('{\n    gap: 7, // local: shape\n  }'))
    ).toHaveLength(1);
  });
});

describe('an inline style prop', () => {
  it('names an off-token number as px', () => {
    expect(off('A.tsx', tsx('{ gap: 7 }'))).toEqual([
      {
        file: 'A.tsx',
        line: 2,
        local: false,
        names: [],
        property: 'gap',
        token: false,
        value: '7px',
      },
    ]);
  });

  it('reads a camel-case property as CSS', () => {
    expect(off('A.tsx', tsx("{ borderRadius: '5px' }"))).toMatchObject([
      { property: 'border-radius', value: '5px' },
    ]);
  });

  it('reads a number with no unit on opacity, zIndex, fontWeight and lineHeight', () => {
    expect(
      off(
        'A.tsx',
        tsx('{ opacity: 0.5, zIndex: 2, fontWeight: 650, lineHeight: 1.4 }')
      ).map(size => [size.property, size.value])
    ).toEqual([
      ['opacity', '0.5'],
      ['z-index', '2'],
      ['font-weight', '650'],
      ['line-height', '1.4'],
    ]);
  });

  it('reads a negative number', () => {
    expect(off('A.tsx', tsx('{ marginLeft: -7 }'))).toMatchObject([
      { value: '-7px' },
    ]);
  });

  it('reads a quoted custom property', () => {
    expect(off('A.tsx', tsx("{ '--reach': '7px' }"))).toMatchObject([
      { property: '--reach', value: '7px' },
    ]);
  });

  it('reads a string with no expression in a template', () => {
    expect(off('A.tsx', tsx('{ gap: `7px` }'))).toMatchObject([
      { value: '7px' },
    ]);
  });

  it('names the token that a number equals', () => {
    expect(sizesIn('A.tsx', tsx('{ gap: 8 }'), tokens)).toMatchObject([
      { names: ['--space-8'], token: false },
    ]);
  });

  it.each([
    ['zero', '{ gap: 0 }'],
    ['a percent', "{ width: '50%' }"],
    ['a keyword', "{ position: 'relative' }"],
    ['a var', "{ color: 'var(--white)' }"],
    ['an identifier', '{ left: x }'],
    ['a call', '{ left: at(1) }'],
    ['a binary expression', '{ borderRadius: size / 4 }'],
    ['a template with an expression', '{ width: `${shown}%` }'],
    ['a template px with an expression', '{ width: `${shown}px` }'],
    ['a shorthand property', '{ width }'],
    ['a spread', '{ ...base }'],
    ['an identifier prop', 'hatchStyle'],
    ['a call prop', 'mark(1)'],
    ['a computed key', '{ [key]: 7 }'],
  ])('skips %s', (_name, style) => {
    expect(off('A.tsx', tsx(style))).toEqual([]);
  });

  it('skips an SVG attribute with a number', () => {
    expect(
      off(
        'A.tsx',
        'export const A = () => <svg viewBox="0 0 24 24"><circle r={4} strokeWidth={1.5} cx={7} /></svg>;\n'
      )
    ).toEqual([]);
  });

  it('skips a style attribute that holds a string', () => {
    expect(
      off('A.tsx', 'export const A = <div style="gap: 7px" />;\n')
    ).toEqual([]);
  });

  it('skips an attribute of another name', () => {
    expect(
      off('A.tsx', 'export const A = <div data={{ gap: 7 }} />;\n')
    ).toEqual([]);
  });

  it('skips a file with no style attribute', () => {
    expect(off('A.tsx', 'export const gap = { gap: 7 };\n')).toEqual([]);
  });
});

// NFR-05
describe('isSizeFile', () => {
  it.each([
    ['features/a/A.module.css', true],
    ['app/globals.css', true],
    ['features/a/A.tsx', true],
    ['features/a/__tests__/A.test.tsx', false],
    ['e2e/a.spec.tsx', false],
    ['app/tokens.css', false],
    ['features/a/a.ts', true],
    ['features/a/a.test.ts', false],
    ['features/a/__tests__/a.ts', false],
    ['scripts/a.mts', false],
  ])('%s is %s', (path, expected) => {
    expect(isSizeFile(path)).toBe(expected);
  });

  it('reads only the timer delays of a .ts file', () => {
    const body = 'export const a = <T,>(x: T) => setTimeout(x, 300);\n';

    expect(off('a.ts', body).map(size => size.value)).toEqual(['300ms']);
    expect(off('a.ts', 'const s = <b style="padding: 7px" />;\n')).toEqual([]);
    expect(off('a.ts', 'setTimeout(fn, 0);\n')).toEqual([]);
  });
});

describe('offTokenProblems', () => {
  it('names the file, line, property and value of each off-token size', () => {
    const sizes = sizesIn(
      'a.module.css',
      css('  gap: 7px;', '  margin: 8px;', '  padding: 9px;'),
      tokens
    );

    expect(offTokenProblems(sizes)).toEqual([
      'a.module.css:2: gap: 7px is off the tokens: use a token (a spacing value takes one) or make it a local value with /* local: <reason> */',
      'a.module.css:3: margin: 8px equals a token: use var(--space-8)',
      'a.module.css:4: padding: 9px is off the tokens: use a token (a spacing value takes one) or make it a local value with /* local: <reason> */',
    ]);
  });

  it('passes a var, a media length that equals a breakpoint, and a local value', () => {
    const sizes = sizesIn(
      'a.module.css',
      `@media (max-width: 639.98px) {\n}\n${css(
        '  margin: var(--space-8);',
        '  --a: 7px; /* local: shape */'
      )}`,
      tokens
    );

    expect(offTokenProblems(sizes)).toEqual([]);
  });
});

describe('the repo', () => {
  const files = trackedFiles().filter(isSizeFile);
  const sizes = files.flatMap(file =>
    sizesIn(file, readFileSync(join(root, file), 'utf8'), real)
  );

  it('finds the files', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('has no off-token size', () => {
    expect(offTokenProblems(sizes)).toEqual([]);
  });

  it('reads no local value of another CSS size file', () => {
    expect(
      foreignLocalReads(
        files
          .filter(file => file.endsWith('.css'))
          .map(file => ({ css: readFileSync(join(root, file), 'utf8'), file }))
      )
    ).toEqual([]);
  });

  it('has no local-value problem in a CSS size file', () => {
    expect(
      files
        .filter(file => file.endsWith('.css'))
        .flatMap(file =>
          localProblems(readFileSync(join(root, file), 'utf8')).map(
            problem => `${file}:${problem.line}: ${problem.text}`
          )
        )
    ).toEqual([]);
  });
});

describe('boardSizeProblems', () => {
  const board = (...styles: Parameters<typeof boardSizeProblems>[1]) =>
    boardSizeProblems('A.dc.html', styles);

  it('names the board, tag, style, property and value of a literal size', () => {
    expect(board({ style: 'padding: 13px; color: red', tag: 'div' })).toEqual([
      'A.dc.html: div style="padding: 13px; color: red": padding 13px is not a token',
    ]);
  });

  it('cuts the style text at 60 characters', () => {
    const [problem] = board({
      style: `margin: 0; ${'color: red; '.repeat(8)}gap: 6px`,
      tag: 'p',
    });

    const start = `margin: 0; ${'color: red; '.repeat(8)}`.slice(0, 60);

    expect(problem).toBe(
      `A.dc.html: p style="${start}": gap 6px is not a token`
    );
  });

  it('reads a size in each property, including the font shorthand', () => {
    expect(
      board({ style: 'font: 600 13px/1.4 serif; gap: 0', tag: 'p' })
    ).toEqual([
      'A.dc.html: p style="font: 600 13px/1.4 serif; gap: 0": font 13px is not a token',
      'A.dc.html: p style="font: 600 13px/1.4 serif; gap: 0": font-weight 600 is not a token',
    ]);
  });

  // NFR-06
  it('fails a keyword weight on a board, in a style and in a shorthand', () => {
    expect(board({ style: 'font-weight: bold', tag: 'b' }), 'a style').toEqual([
      'A.dc.html: b style="font-weight: bold": font-weight bold is not a token',
    ]);
    expect(board({ style: { fontWeight: 'lighter' }, tag: 'i' })).toEqual([
      'A.dc.html: i style="font-weight: lighter": font-weight lighter is not a token',
    ]);
    expect(
      board({ style: 'font: bolder var(--s) serif', tag: 'p' }),
      'a shorthand'
    ).toEqual([
      'A.dc.html: p style="font: bolder var(--s) serif": font-weight bolder is not a token',
    ]);
    expect(
      board({ style: 'font: normal var(--s) serif', tag: 'p' }),
      'normal'
    ).toEqual([]);
    expect(board({ style: 'font-weight: inherit', tag: 'p' })).toEqual([]);
  });

  it('reads a number of a style object as px, except a unitless property', () => {
    expect(
      board({
        style: { flex: 1, fontWeight: 600, paddingTop: 6, width: '50%' },
        tag: 'div',
      })
    ).toEqual([
      'A.dc.html: div style="flex: 1; font-weight: 600; padding-top: 6px; width: 50%": font-weight 600 is not a token',
      'A.dc.html: div style="flex: 1; font-weight: 600; padding-top: 6px; width: 50%": padding-top 6px is not a token',
    ]);
  });

  it('reads a React unitless number of a style object as a number, as a .tsx file does', () => {
    expect(
      board({
        style: {
          aspectRatio: 1.5,
          gridColumn: 2,
          scale: 2,
        },
        tag: 'svg',
      })
    ).toEqual([]);
    expect(board({ style: { strokeWidth: 3 }, tag: 'svg' })).toHaveLength(1);
    expect(
      sizesIn('A.tsx', tsx('{ gridColumn: 2, scale: 2 }'), tokens)
    ).toEqual([]);
  });

  it.each([
    'padding: 0',
    'width: 50%',
    'width: 100vw',
    'height: 100dvh',
    'grid-template-columns: 1fr 2fr',
    'flex: 1',
    'width: calc(var(--a) * 1px)',
    'padding: var(--space-inset-m)',
    'width: calc(100% - var(--layout-menu-width))',
  ])('passes %s', style => {
    expect(board({ style, tag: 'div' })).toEqual([]);
  });

  it.each(['shape', 'drawing', 'frame'])(
    'passes a size on the grid of an element with data-own="%s"',
    own => {
      expect(
        board({ own, style: 'width: 1440px; height: 900px', tag: 'div' })
      ).toEqual([]);
    }
  );

  // NFR-05
  it.each([
    [
      'nudge',
      'width: 1440px',
      'width 1440px is outside data-own="nudge" (1px)',
    ],
    [
      'shape',
      'width: 26px',
      'width 26px is outside data-own="shape" (px on the 4px grid or em)',
    ],
    [
      'shape',
      'margin: 8px',
      'margin 8px is outside data-own="shape" (px on the 4px grid or em)',
    ],
    [
      'frame',
      'padding: 72px',
      'padding 72px is outside data-own="frame" (px on the 4px grid)',
    ],
    [
      'drawing',
      'margin: 3px',
      'margin 3px is outside data-own="drawing" (any value)',
    ],
    [
      'shape',
      'padding: 0.5em',
      'padding 0.5em is outside data-own="shape" (px on the 4px grid or em)',
    ],
  ])('fails data-own="%s" with %s', (own, style, text) => {
    expect(board({ own, style, tag: 'div' })).toEqual([
      `A.dc.html: div style="${style}": ${text}`,
    ]);
  });

  it('passes a 1px nudge in any property, and an em shape', () => {
    expect(
      board({
        own: 'nudge',
        style: 'margin: -1px; padding-top: 1px',
        tag: 'div',
      })
    ).toEqual([]);
    expect(board({ own: 'shape', style: 'margin: 1em', tag: 'div' })).toEqual(
      []
    );
  });

  it('passes a map point under drawing, and fails a px left or top', () => {
    expect(
      board({
        own: 'drawing',
        style: 'left: var(--point-x); top: calc(var(--point-y) - var(--a))',
        tag: 'div',
      })
    ).toEqual([]);
    expect(
      board({ own: 'drawing', style: 'left: 545px; top: 250px', tag: 'div' })
    ).toEqual([
      'A.dc.html: div style="left: 545px; top: 250px": left 545px is not a map point: use var(--point-x) or var(--point-y)',
      'A.dc.html: div style="left: 545px; top: 250px": top 250px is not a map point: use var(--point-x) or var(--point-y)',
    ]);
  });

  // NFR-05, NFR-06
  it('passes the size of a font under drawing, and fails its line', () => {
    expect(
      board({
        own: 'drawing',
        style: 'font: italic 600 11px Public Sans, sans-serif',
        tag: 'span',
      })
    ).toEqual([]);
    expect(
      board({
        own: 'drawing',
        style: 'font: 600 14px/22px Inter',
        tag: 'span',
      })
    ).toEqual([
      'A.dc.html: span style="font: 600 14px/22px Inter": line-height 22px is outside data-own="drawing" (any value)',
    ]);
    expect(
      board({ own: 'drawing', style: 'font: inherit', tag: 'span' })
    ).toEqual([]);
    expect(
      board({ own: 'shape', style: 'font: 600 12px Inter', tag: 'span' })
    ).toEqual([
      'A.dc.html: span style="font: 600 12px Inter": font-size 12px is outside data-own="shape" (px on the 4px grid or em)',
    ]);
  });

  it('names a reason that is not listed, and still reads the sizes', () => {
    expect(board({ own: 'misc', style: 'width: 9px', tag: 'div' })).toEqual([
      'A.dc.html: div data-own="misc" is not a listed reason: use shape, nudge, drawing or frame',
      'A.dc.html: div style="width: 9px": width 9px is not a token',
    ]);
  });

  it('reads each rule of a <style> block, with its selector', () => {
    expect(
      board({
        style:
          '/* c */ a:focus-visible { outline: var(--focus-width) solid red; outline-offset: 2px }\n@media (min-width: 600px) { .b, .c { font-size: 13px; gap: 0 } }',
        tag: 'style',
      })
    ).toEqual([
      'A.dc.html: <style> @media: min-width 600px is not a token',
      'A.dc.html: <style> a:focus-visible: outline-offset 2px is not a token',
      'A.dc.html: <style> .b, .c: font-size 13px is not a token',
    ]);
  });

  it('reads a length in an @media condition, and passes one with none', () => {
    expect(
      board({
        style: '@media (hover: hover) { a:hover { color: red } }',
        tag: 'style',
      })
    ).toEqual([]);
    expect(
      board({
        style:
          '@media (max-width: 639.98px) and (min-height: 1px) { a { color: red } }',
        tag: 'style',
      })
    ).toEqual([
      'A.dc.html: <style> @media: max-width 639.98px is not a token',
      'A.dc.html: <style> @media: min-height 1px is not a token',
    ]);
  });

  it('skips an empty declaration and a part with no colon', () => {
    expect(board({ style: ';; width', tag: 'div' })).toEqual([]);
  });
});
