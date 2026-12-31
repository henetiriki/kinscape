import { existsSync, globSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import * as generatedTokens from '@ks/design/tokens.generated.ts';
import { read, root } from '@ks/lib/design/__tests__/repo-files.ts';
import { strayColours } from '@ks/lib/design/css.mts';
import {
  dtcgProblems,
  resolvedText,
  tokenLeaves,
} from '@ks/lib/design/dtcg.mts';
import { keyOf } from '@ks/lib/design/groups.mts';
import { noteProblems } from '@ks/lib/design/notes.mts';
import { scaleProblems } from '@ks/lib/design/scales.mts';
import { spacingTokenProblems } from '@ks/lib/design/spacing.mts';
import {
  shadowProblems,
  typeStepProblems,
  uppercaseRoles,
} from '@ks/lib/design/step-rules.mts';
import { sumProblems } from '@ks/lib/design/sums.mts';
import { neighbourProblems, tintProblems } from '@ks/lib/design/tints.mts';
import { typedTokenProblems } from '@ks/lib/design/typed.mts';
import { readConfigs, spansOf } from '@ks/scripts/map-shapes.mts';
import { generate, OUTPUTS } from '@ks/scripts/tokens.mts';

const source = JSON.parse(read('design/kinscape.tokens.json'));
const roles = Object.entries<{
  font: { $value: string };
  line: { $value: string };
  size: { $value: string };
}>(source.type);

// Fails locally and in CI's test job when an output lags design/kinscape.tokens.json.
it.each(Object.values(OUTPUTS))(
  'has %s up to date with design/kinscape.tokens.json',
  async path => {
    expect(read(path), `${path} is out of date: run \`npm run tokens\``).toBe(
      (await generate(root))[path]
    );
  }
);

describe('design/tokens.generated.ts', () => {
  // The steps of `scale` are no output (#1197 D10).
  const groups = Object.keys(source).filter(
    key => !key.startsWith('$') && key !== 'scale'
  );

  it('holds no scale', () => {
    expect('scale' in generatedTokens).toBe(false);
  });

  it.each(groups)('holds the resolved value of each %s token', group => {
    const generated: Record<string, unknown> = generatedTokens;

    for (const { $type, path } of tokenLeaves(source[group], [group])) {
      const text = resolvedText(source, path.join('.'));
      const held = path.reduce<unknown>(
        (at, key) => (at as Record<string, unknown>)[key],
        generated
      );

      // A `map` number stays a number; each other value is its CSS text.
      expect(held, path.join('.')).toBe(
        group === 'map' && $type === 'number' ? Number(text) : text
      );
    }
  });

  it('holds the hatch stripe as rgba() text of its tokens', () => {
    expect(generatedTokens.hatchLine).toBe('rgba(139, 74, 28, 0.34)');
  });

  // MAP-02
  it('holds the land texture and no hillshade', () => {
    expect(generatedTokens.map).toHaveProperty('texture.opacity', 0.3);
    expect(generatedTokens.map).not.toHaveProperty('hillshade');
  });

  it('holds no notes', () => {
    expect('notes' in generatedTokens).toBe(false);
  });

  it('fails the type check on a token that does not exist', () => {
    // @ts-expect-error `nope` is not a token
    expect(generatedTokens.colour.nope).toBeUndefined();
  });
});

it('has each step of design/kinscape.tokens.json as its settings give it', () => {
  expect(scaleProblems(source), 'run `npm run tokens`').toEqual([]);
});

// NFR-06
it('holds each shadow layer on the steps of scale.shadow', () => {
  expect(shadowProblems(source)).toEqual([]);
});

// NFR-06
it('holds each type weight and tracking on its scale step', () => {
  expect(
    typeStepProblems(
      source,
      uppercaseRoles(read('app/components/foundation/Text.module.css'))
    )
  ).toEqual([]);
});

// NFR-05, NFR-06
describe('the spacing tokens', () => {
  it('holds no typed spacing token except a nudge', () => {
    expect(spacingTokenProblems(source)).toEqual([]);
  });

  it.each([
    ['layout.popup-gap', 16],
    ['layout.pin-popup-gap', 32],
    ['layout.popup-point-y', 92],
    ['layout.dialog-gap', 92],
    ['layout.phone.sources-top', 64],
    ['layout.date-callout-lift', 52],
    ['focus.offset', 4],
    ['motion.press-offset', 1],
  ])('gives %s %ipx', (name, px) => {
    const text = resolvedText(source, name);
    const length = Number.parseFloat(text);

    expect(text.endsWith('rem') ? length * 16 : length).toBe(px);
  });
});

// NFR-05, NFR-06 (SC.15.5)
describe('the length scale and the widths', () => {
  const px = (path: string) => Number.parseFloat(resolvedText(source, path));
  const tokenAt = (path: string) =>
    path.split('.').reduce((at, key) => at[key], source);

  it('holds the settings of the length scale', () => {
    expect(source.scale.length.$extensions.kinscape).toEqual({
      above: 12,
      base: 128,
      below: 3,
      mode: 'ratio',
      ratio: 1.189,
      round: 4,
      unit: 'px',
    });
  });

  it('has the steps 100 to 1600, from 76px to 1020px', () => {
    expect(
      Object.keys(source.scale.length)
        .filter(key => !key.startsWith('$'))
        .map(key => [key, px(`scale.length.${key}`)])
    ).toEqual([
      ['100', 76],
      ['200', 92],
      ['300', 108],
      ['400', 128],
      ['500', 152],
      ['600', 180],
      ['700', 216],
      ['800', 256],
      ['900', 304],
      ['1000', 360],
      ['1100', 432],
      ['1200', 512],
      ['1300', 608],
      ['1400', 724],
      ['1500', 860],
      ['1600', 1020],
    ]);
  });

  // Token, step, px.
  const STEPS: [string, number, number][] = [
    ['size.date-field', 600, 180],
    ['size.people-dates', 700, 216],
    ['size.people-edit', 100, 76],
    ['size.messages-reason', 700, 216],
    ['size.messages-action', 600, 180],
    ['size.panel', 900, 304],
    ['size.loading-xs', 400, 128],
    ['size.loading-s', 500, 152],
    ['size.loading-m', 600, 180],
    ['size.loading-l', 700, 216],
    ['size.pin-count-card', 1100, 432],
    ['size.credits-caption', 400, 128],
    ['size.gallery-frame', 1200, 512],
    ['layout.popup-width', 900, 304],
    ['layout.phone-sample', 1000, 360],
    ['layout.credits-width', 900, 304],
    ['layout.sources-layer', 600, 180],
    ['layout.sources-licence', 500, 152],
    ['layout.sources-checked', 400, 128],
    ['layout.people-filter', 1200, 512],
    ['layout.people-no-match', 1100, 432],
    ['layout.people-failed', 1300, 608],
    ['layout.person-list', 1200, 512],
    ['layout.person-alert', 1300, 608],
    ['layout.date-callout', 1000, 360],
    ['layout.menu-width', 900, 304],
    ['layout.dialog-width', 1400, 724],
    ['layout.notice-width', 1000, 360],
    ['layout.search-width', 1000, 360],
    ['layout.content-width', 1600, 1020],
    ['layout.sign-in.hero', 1300, 608],
    ['layout.sign-in.hero-min', 1100, 432],
    ['layout.sign-in.hero-phone', 600, 180],
    ['layout.sign-in.pane', 1100, 432],
    ['layout.sign-in.form', 1000, 360],
    ['layout.sign-in.copy', 1200, 512],
    ['layout.sign-in.tagline', 1000, 360],
    ['layout.dock-height', 600, 180],
    ['layout.phone.sheet-collapsed', 400, 128],
    ['layout.phone.sheet-expanded', 1100, 432],
    ['layout.relationship-dates', 800, 256],
    ['layout.chain-label', 100, 76],
    ['layout.token-input', 300, 108],
  ];

  it.each(STEPS)(
    'has %s refer to scale.length.%i, %ipx',
    (path, step, size) => {
      expect(tokenAt(path).$value).toBe(`{scale.length.${step}}`);
      expect(resolvedText(source, path)).toBe(`${size}px`);
    }
  );

  it('has size.handle refer to scale.space.700, 44px, in rem', () => {
    expect(source.size.handle.$value).toBe('{scale.space.700}');
    expect(resolvedText(source, 'size.handle')).toBe('2.75rem');
  });

  it('has layout.person-list-empty hold the field width as a sum, 264px', () => {
    const token = source.layout['person-list-empty'];

    expect(token.$extensions.kinscape.sum).toEqual([
      { token: '{size.panel}' },
      { times: -2, token: '{space.inset.2xs}' },
      { times: -2, token: '{space.inset.m}' },
    ]);
    expect(token.$value).toEqual({ unit: 'px', value: 264 });
    expect(sumProblems(source)).toEqual([]);
  });

  it('says "Width" for layout.sign-in.hero, which is a flex-basis', () => {
    expect(source.layout['sign-in'].hero.$description).toMatch(/^Width of/);
  });

  it('holds no typed px size or layout token without a reason label', () => {
    expect(typedTokenProblems(source)).toEqual([]);
  });

  it('labels size.touch with "A floor:"', () => {
    expect(tokenAt('size.touch').$description.startsWith('A floor:')).toBe(
      true
    );
  });

  it('names the typed token that has no label', () => {
    const typed = structuredClone(source);

    delete typed.size.touch.$description;

    expect(typedTokenProblems(typed)).toEqual([
      expect.stringContaining('size.touch'),
    ]);
  });
});

// NFR-06 (SC.14)
describe('the rounding scale', () => {
  it('uses grid mode with the steps 4, 8, 12 and 16px', () => {
    const scale = source.scale.radius as Record<string, unknown>;

    expect((scale.$extensions as { kinscape: unknown }).kinscape).toMatchObject(
      { grid: 4, mode: 'grid', steps: 4 }
    );
    expect(
      Object.keys(scale)
        .filter(key => !key.startsWith('$'))
        .map(key => resolvedText(source, `scale.radius.${key}`))
    ).toEqual(['4px', '8px', '12px', '16px']);
  });

  it.each([
    ['link', '4px'],
    ['bar', '999px'],
    ['small', '4px'],
    ['control', '8px'],
    ['panel', '12px'],
    ['segment', '12px'],
    ['sheet', '16px'],
    ['full', '999px'],
  ])('gives radius.%s the value %s', (name, value) => {
    expect(resolvedText(source, `radius.${name}`)).toBe(value);
  });

  it('refers radius.bar to radius.full and holds no other token', () => {
    expect(source.radius.bar.$value).toBe('{radius.full}');
    expect(Object.keys(source.radius).toSorted()).toEqual([
      'bar',
      'control',
      'full',
      'link',
      'panel',
      'segment',
      'sheet',
      'small',
    ]);
  });
});

// NFR-05, NFR-06 (SC.13)
describe('the spacing and control sizes', () => {
  const rem = (path: string) => Number.parseFloat(resolvedText(source, path));

  it('has the hybrid space steps 100 to 900 and no step 1000', () => {
    expect(
      Object.keys(source.scale.space)
        .filter(key => !key.startsWith('$'))
        .map(key => [key, rem(`scale.space.${key}`) * 16])
    ).toEqual([
      ['100', 4],
      ['200', 8],
      ['300', 12],
      ['400', 16],
      ['500', 24],
      ['600', 32],
      ['700', 44],
      ['800', 64],
      ['900', 92],
    ]);
  });

  it.each([
    ['control-small', 28],
    ['control-medium', 40],
    ['control-large', 48],
  ])('gives size.%s its parts as %ipx', (name, height) => {
    const line = rem(
      `type.${name === 'control-small' ? 'control-small' : 'control'}.line`
    );
    const inset =
      { 'control-large': 's', 'control-medium': 'xs' }[name] ?? '2xs';

    expect(line * 16 + 2 * rem(`space.inset.${inset}`) * 16).toBe(height);
    expect(height % 4).toBe(0);
    expect(resolvedText(source, `size.${name}`)).toBe(`${height}px`);
    expect(sumProblems(source)).toEqual([]);
  });

  it.each([
    ['control', 'control-medium'],
    ['field', 'control-medium'],
    ['control-l', 'control-large'],
    ['field-l', 'control-large'],
    ['search', 'control-large'],
    ['control-s', 'control-small'],
    ['control-xs', 'control-small'],
    ['chip', 'control-small'],
    ['chip-s', 'control-small'],
  ])('has size.%s refer to size.%s', (name, size) => {
    expect(source.size[name].$value).toBe(`{size.${size}}`);
    expect(read(OUTPUTS.css)).toContain(`--size-${name}: var(--size-${size});`);
  });

  // NFR-05, NFR-06: each height token refers to a step or another token, or holds a sum.
  it.each([
    ['size', 'checkbox', '{scale.line.300}'],
    ['size', 'handle-height', '{scale.space.100}'],
    ['size', 'track', '{scale.space.100}'],
    ['size', 'divider', '{scale.space.600}'],
    ['layout', 'page-header', '{scale.space.800}'],
    ['layout', 'popup-pin-min', '{scale.space.600}'],
    ['layout', 'click-popup-min', '{layout.popup-point-y}'],
    ['layout', 'loading-bar', '{scale.line.300}'],
  ])('has %s.%s refer to %s', (family, name, value) => {
    expect(source[family][name].$value).toBe(value);
  });

  it.each([
    ['size', 'chip-remove', 26, 'size-chip-s) + -2 * var(--border-hairline'],
    ['size', 'row-l', 52, 'size-touch) + 2 * var(--space-inset-2xs'],
    ['size', 'row-xl', 60, 'size-touch) + 2 * var(--space-inset-xs'],
    [
      'layout',
      'page-header-phone',
      60,
      'size-touch) + 2 * var(--space-inset-xs',
    ],
    ['layout', 'action-bar', 72, 'size-control) + 2 * var(--space-inset-m'],
  ])('has %s.%s hold a sum of %ipx', (family, name, px, text) => {
    expect(resolvedText(source, `${family}.${name}`)).toBe(`${px}px`);
    expect(read(OUTPUTS.css)).toContain(
      `--${family}-${name}: calc(var(--${text}));`
    );
    expect(sumProblems(source)).toEqual([]);
  });

  it('writes each control size as a calc() of var() names', () => {
    expect(read(OUTPUTS.css)).toContain(
      '--size-control-medium: calc(var(--type-control-line) + 2 * var(--space-inset-xs));'
    );
  });

  it('names a stale control-size $value', () => {
    const stale = structuredClone(source);

    stale.size['control-medium'].$value.value = 44;

    expect(sumProblems(stale)).toEqual([
      'size.control-medium: $value is 44px, the parts give 40px',
    ]);
  });
});

// NFR-05, NFR-06: text and spacing follow the reader's text size, so they are rem.
describe('the units of app/tokens.css', () => {
  const declared = [
    ...read(OUTPUTS.css).matchAll(/^[ \t]+(--[\w-]+): (.+);$/gm),
  ];
  const valuesOf = (name: RegExp) =>
    declared
      .filter(([, key]) => name.test(key))
      .map(([, key, value]) => ({ key, value }));
  const LENGTH = /^-?(?:\d+(?:\.\d+)?|\.\d+)(px|rem)$/;

  it('writes each type size, line height and space token in rem', () => {
    const rows = [
      ...valuesOf(/^--type-[\w-]+-(size|line)$/),
      ...valuesOf(/^--space-/),
    ];

    expect(rows.length).toBeGreaterThan(20);
    expect(
      rows.filter(({ value }) => !/^(?:\d+(?:\.\d+)?|\.\d+)rem$/.test(value))
    ).toEqual([]);
  });

  it('writes each size, radius and focus length in px, or in rem from a rem scale step', () => {
    const rows = valuesOf(/^--(size|radius|focus)-/).filter(({ value }) =>
      LENGTH.test(value)
    );

    expect(rows.length).toBeGreaterThan(10);
    // A `size` or `focus` token whose source refers to a rem `scale` step is rem, so it grows with the reader's text.
    // Any other `size` token (a `length` step too), a radius and a focus length are px.
    expect(
      rows.filter(({ key, value }) => {
        const [, group, name] = /^--(size|radius|focus)-(.+)$/.exec(key)!;
        const token =
          group === 'radius'
            ? undefined
            : (source[group] as Record<string, { $value?: unknown }>)[name];
        const refersToRemScale =
          typeof token?.$value === 'string' &&
          token.$value.startsWith('{scale.') &&
          resolvedText(source, `${group}.${name}`).endsWith('rem');

        return value.endsWith('rem') !== refersToRemScale;
      })
    ).toEqual([]);
  });

  it('writes each layout token as a length, a var() or a calc() of var() names', () => {
    const rows = valuesOf(/^--layout-/);
    const named = '(?:space|size|layout|type)-[\\w-]+';
    const part = `(?:-?\\d+ \\* )?var\\(--${named}\\)`;
    const allowed = [
      /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem)$/,
      new RegExp(`^var\\(--${named}\\)$`),
      new RegExp(`^calc\\(${part}(?: \\+ ${part})*\\)$`),
    ];

    expect(rows.length).toBeGreaterThan(5);
    expect(
      rows.filter(({ value }) => !allowed.some(form => form.test(value)))
    ).toEqual([]);
  });
});

// The CSS leaves out most map tokens, so a reference to one would name no variable.
it('defines each var() of app/tokens.css there, or as a next/font variable', () => {
  const css = read(OUTPUTS.css);
  const defined = new Set(
    [...css.matchAll(/^[ \t]+(--[\w-]+):/gm)].map(([, name]) => name)
  );
  const used = [...css.matchAll(/var\((--[\w-]+)\)/g)].map(([, name]) => name);

  expect(used.length).toBeGreaterThan(0);
  expect(
    used.filter(name => !defined.has(name) && !name.startsWith('--next-font-'))
  ).toEqual([]);
});

it('has design/kinscape.tokens.json follow the DTCG 2025.10 rules', () => {
  expect(dtcgProblems(JSON.parse(read('design/kinscape.tokens.json')))).toEqual(
    []
  );
});

// Snapshots are written values only; each colour in them must be a token (opacity aside).
describe('the design snapshots', () => {
  const snapshots = readdirSync(join(root, 'design/source')).filter(name =>
    name.endsWith('.html')
  );

  it('are all checked', () => {
    expect(snapshots).toHaveLength(147);
  });

  it.each(snapshots)('%s uses only token colours', name => {
    expect(strayColours(read(`design/source/${name}`), source)).toEqual([]);
  });
});

const COLOUR_LITERAL = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i;

describe('colour literals', () => {
  const components = globSync(
    ['app/components/*/*.tsx', 'features/*/components/*.tsx', 'lib/ui/*.tsx'],
    { cwd: root }
  ).toSorted();

  const modules = globSync(
    ['app/**/*.module.css', 'features/**/*.module.css', 'lib/ui/*.module.css'],
    {
      cwd: root,
    }
  ).toSorted();

  it('finds the components and the CSS modules', () => {
    expect(components).toHaveLength(115);
    expect(modules.length).toBeGreaterThanOrEqual(9);
  });

  it.each([
    'app/globals.css',
    'features/map/style.ts',
    ...globSync('features/map/layers/*.ts', { cwd: root }).toSorted(),
    ...components,
    ...modules,
  ])('%s has none', path => {
    expect(read(path)).not.toMatch(COLOUR_LITERAL);
  });
});

// DM.4.3: every control lives in a module, so the shared sheet is gone.
it('has no controls.css and nothing imports it', () => {
  const sources = globSync('{app,features,lib,e2e}/**/*.{ts,tsx,css}', {
    cwd: root,
  }).filter(path => !path.endsWith('design.test.ts'));

  expect(existsSync(join(root, 'app/controls.css'))).toBe(false);
  expect(sources.filter(path => read(path).includes('controls.css'))).toEqual(
    []
  );
});

// The thumb is a pseudo-element the browser won't report, so check the source.
it('colours the slider thumb with the brand token', () => {
  const thumbs = read('features/map/components/DateSlider.module.css').match(
    /::-(?:webkit|moz)-(?:slider|range)-thumb \{[^}]*\}/g
  );

  expect(thumbs).toHaveLength(2);
  expect(thumbs!.every(rule => rule.includes('background: var(--brand)'))).toBe(
    true
  );
});

// NFR-05, NFR-06: each furniture token refers to a token or holds a sum of tokens, so it follows the reader's text size.
describe('the furniture tokens', () => {
  const REFERS: [string, string][] = [
    ['size.gutter', '{scale.space.500}'],
    ['size.gutter-phone', '{scale.space.400}'],
    ['layout.account-top', '{size.gutter}'],
    ['layout.search-top', '{size.gutter}'],
    ['layout.credits-bottom', '{scale.space.100}'],
    ['layout.phone.pill-top', '{size.gutter-phone}'],
    ['layout.phone.banner-top', '{layout.phone.layers-top}'],
  ];
  const SUMS: [string, [string, number][], number][] = [
    [
      'layout.furniture-top',
      [
        ['layout.search-top', 1],
        ['size.search', 1],
        ['space.gap.m', 1],
      ],
      88,
    ],
    [
      'layout.furniture-bottom',
      [
        ['layout.credits-bottom', 2],
        ['type.credits.line', 1],
      ],
      24,
    ],
    [
      'layout.dock-left',
      [
        ['size.gutter', 2],
        ['size.panel', 1],
      ],
      352,
    ],
    [
      'layout.person-list-empty',
      [
        ['size.panel', 1],
        ['space.inset.2xs', -2],
        ['space.inset.m', -2],
      ],
      264,
    ],
    [
      'layout.phone.layers-top',
      [
        ['layout.phone.pill-top', 1],
        ['size.search', 1],
        ['space.gap.m', 1],
      ],
      80,
    ],
    [
      'layout.phone.sheet-top',
      [
        ['layout.phone.pill-top', 1],
        ['size.search', 1],
        ['space.gap.s', 1],
      ],
      76,
    ],
    [
      'layout.phone.overlay-top',
      [
        ['layout.phone.layers-top', 1],
        ['size.field-l', 1],
        ['space.gap.m', 1],
      ],
      144,
    ],
    [
      'layout.phone.date-message-bottom',
      [
        ['layout.phone.sheet-collapsed', 1],
        ['space.gap.s', 1],
      ],
      140,
    ],
  ];
  const tokenAt = (path: string) =>
    path.split('.').reduce((at, key) => at[key], source);

  it.each(REFERS)('has %s refer to %s', (path, reference) => {
    expect(tokenAt(path).$value).toBe(reference);
  });

  it.each(SUMS)(
    'has %s hold its sum of %j, %ipx now',
    (path, parts, height) => {
      const token = tokenAt(path);

      expect(token.$extensions.kinscape.sum).toEqual(
        parts.map(([name, times]) =>
          times === 1 ? { token: `{${name}}` } : { times, token: `{${name}}` }
        )
      );
      expect(token.$value).toEqual({ unit: 'px', value: height });
    }
  );
});

// DM.13.8: layout values live in tokens.json, not in the screens that use them.
describe('layout tokens', () => {
  it('places a popup from its gap and popup-point-y, pointer on the right edge', () => {
    const placed = read('app/components/overlays/PlacedAt.module.css');
    const popup = read('app/components/overlays/Popup.module.css');

    expect(placed).toContain('-100% - var(--gap)');
    expect(placed).toContain('var(--y) - var(--layout-popup-point-y)');
    expect(placed).toContain('var(--layout-furniture-top)');
    expect(placed).toContain('z-index: var(--z-popup)');
    expect(read('app/components/overlays/Popup.tsx')).toContain(
      "gap='popup-gap'"
    );
    expect(popup).toMatch(/\.placedPointer \{[^}]*left: 100%/);
    expect(popup).toMatch(
      /\.placedPointer \{[^}]*top: var\(--pointer-y, var\(--layout-popup-point-y\)\)/
    );
  });
});

/** The levels that have no tint of their own. */
const UNTINTED: readonly string[] = ['area', 'district'];

// The only type styles under 12.5px, each with the reason it is small.
const SMALL_TYPE: Record<string, { reason: string; size: number }> = {
  credits: {
    reason:
      'The licences need the credits line on the map at all times (NFR-08). 11px is the floor of the type scale, so the line covers the least of the map.',
    size: 11,
  },
  overline: {
    reason:
      'Capitals at weight 600 with 0.1em tracking: an 11px capital (7.95px) is taller than the 6.72px lower case of 13px text',
    size: 11,
  },
};

describe('design/kinscape.tokens.json and design/tokens.generated.ts', () => {
  it('has a note for every token that needs one, and none for any other', () => {
    expect(
      noteProblems(JSON.parse(read('design/kinscape.tokens.json')))
    ).toEqual([]);
  });

  it('keeps the z layers in order, with the MapLibre corners (z-index 2) between furniture and the action bar', () => {
    const { z } = generatedTokens;
    const layers = [z.furniture, z['action-bar'], z.popup, z.menu, z.modal].map(
      Number
    );

    expect(layers).toEqual([1, 10, 20, 30, 40]);
    expect(layers.toSorted((a, b) => a - b)).toEqual(layers);
    expect(layers[0]).toBeLessThan(2);
    expect(layers[1]).toBeGreaterThan(2);
  });

  it('holds only the inset, gap and stack roles in space, and gives space.gap.2xl 32px (2rem)', () => {
    expect(Object.keys(source.space).toSorted()).toEqual([
      'gap',
      'inset',
      'stack',
    ]);
    expect(resolvedText(source, 'space.gap.2xl')).toBe('2rem');
  });

  // NFR-06
  it('sets each type style to 12.5px or more, except the styles in SMALL_TYPE', () => {
    const sizes = Object.entries<{ size: string }>(generatedTokens.type).map(
      ([name, style]) =>
        [
          name,
          Number.parseFloat(
            keyOf(
              String(Number.parseFloat(style.size)),
              style.size.replace(/[\d.]+/, '')
            )
          ),
        ] as const
    );
    const small = Object.fromEntries(sizes.filter(([, size]) => size < 12.5));

    for (const [name, size] of sizes) {
      expect(Number.isFinite(size), name).toBe(true);
    }
    expect(small).toEqual(
      Object.fromEntries(
        Object.entries(SMALL_TYPE).map(([name, entry]) => [name, entry.size])
      )
    );
  });

  // NFR-06
  it('sets each type size to max(11, 16 × 1.25ⁿ rounded to a pixel), from step 200 to 900', () => {
    const px = (name: string) =>
      Number.parseFloat(resolvedText(source, `scale.text.${name}`)) * 16;

    expect(source.scale.text.$extensions.kinscape).toMatchObject({
      min: 11,
      ratio: 1.25,
    });
    expect(
      [200, 300, 400, 500, 600, 700, 800, 900].map(step => px(String(step)))
    ).toEqual(
      [-2, -1, 0, 1, 2, 3, 4, 5].map(power =>
        Math.max(11, Math.round(16 * 1.25 ** power))
      )
    );
  });

  // NFR-06
  it('builds the durations from base 120 and ratio 1.414, with no typed list', () => {
    expect(source.scale.duration.$extensions.kinscape).toEqual({
      above: 2,
      base: 120,
      below: 1,
      mode: 'ratio',
      ratio: 1.414,
      round: 10,
      unit: 'ms',
    });
  });

  // NFR-06
  it('sets each line height to 1.5 × its size on a body role, 1.25 × on a heading, in steps of 4px', () => {
    const px = (path: string) =>
      Number.parseFloat(resolvedText(source, path)) * 16;
    const roundTo4 = (value: number) => Math.floor(value / 4 + 0.5) * 4;

    for (const [name, role] of roles) {
      const heading = role.font.$value === '{font.display}';
      const ratio = heading ? 1.25 : 1.5;
      const text = px(`type.${name}.size`);

      expect(px(`type.${name}.line`), name).toBe(roundTo4(text * ratio));
    }
  });

  // NFR-06
  it('gives each line of a role the step of its size, in the group of its font', () => {
    for (const [name, role] of roles) {
      const step = role.size.$value.slice(0, -1).split('.').at(-1);
      const group =
        role.font.$value === '{font.display}' ? 'line-heading' : 'line';

      expect(role.line.$value, name).toBe(`{scale.${group}.${step}}`);
    }
  });

  // NFR-06
  it('sets the page title to step 800, and step 700 on a phone', () => {
    const phone = source.type.h1.$extensions.kinscape.breakpoints.phone;

    expect(source.type.h1.size.$value).toBe('{scale.text.800}');
    expect(phone).toEqual({
      line: '{scale.line-heading.700}',
      size: '{scale.text.700}',
    });
    expect(read(OUTPUTS.css)).toContain(
      '--type-h1-size: 1.9375rem;\n    --type-h1-line: 2.5rem;'
    );
  });

  // NFR-06
  it('sets each map label to 11px or more', () => {
    const labels = Object.entries<{ size?: number }>(
      generatedTokens.map as unknown as Record<string, { size?: number }>
    ).filter(
      ([name, value]) =>
        name.endsWith('-label') && typeof value === 'object' && 'size' in value
    );

    expect(labels.map(([name]) => name)).toEqual([
      'district-label',
      'polity-label',
      'contested-label',
      'place-label',
      'water-label',
      'river-label',
      'context-label',
    ]);
    for (const [name, value] of labels) {
      expect(value.size, name).toBeGreaterThanOrEqual(11);
    }
  });

  // BND-01
  it('tints each drawn Polity, and each tint has an id in data/polities.json', () => {
    // Each area has the one tint `map.area.fill`, and a district has none.
    const drawn = [
      ...globSync('data/boundaries/**/*.geojson', { cwd: root }).flatMap(path =>
        (
          JSON.parse(read(path)).features as {
            properties: { level: string; polity: string };
          }[]
        )
          .filter(({ properties }) => !UNTINTED.includes(properties.level))
          .map(feature => feature.properties.polity)
      ),
      ...globSync('data/shapes/*.json', { cwd: root })
        .map(
          path => JSON.parse(read(path)) as { level?: string; polity: string }
        )
        .filter(file => !UNTINTED.includes(file.level ?? ''))
        .map(file => file.polity),
    ];
    const ids = (
      JSON.parse(read('data/polities.json')) as { polities: { id: string }[] }
    ).polities.map(row => row.id);

    expect(
      tintProblems(Object.keys(generatedTokens.map.polity), drawn, ids)
    ).toEqual([]);
  });

  // MAP-04
  it('gives each colony of 1900 the tint of its republic', () => {
    const { polity } = generatedTokens.map;

    expect(polity['orange-river-colony']).toBe('#e3d2b2');
    expect(polity['transvaal-colony']).toBe('#d9cfba');
    expect(polity['orange-river-colony']).toBe(
      polity['orange-free-state-republic']
    );
    expect(polity['transvaal-colony']).toBe(polity['south-african-republic']);
  });

  // MAP-01
  it('keeps two neighbours before 31 May 1910 at a colour distance of 6 or more', () => {
    const spans = readConfigs(root)
      .filter(config => !UNTINTED.includes(config.level ?? ''))
      .flatMap(spansOf);

    expect(spans.length).toBeGreaterThan(0);
    expect(
      neighbourProblems(spans, generatedTokens.map.polity, '1910-05-31')
    ).toEqual([]);
  });
});
