/** Style Dictionary for KinScape: the DTCG token file in, `app/tokens.css`, `design/tokens.generated.ts` and `type-face.module.css` out. */

import type {
  DesignTokens,
  FormatFnArguments,
  TransformedToken,
} from 'style-dictionary/types';

import StyleDictionary from 'style-dictionary';

import type { DtcgTree, Tree } from '#ks/lib/design/types.ts';

import { queriesOf } from '#ks/lib/design/breakpoints.mts';
import {
  cssName,
  fontStack,
  hexChannels,
  isMapShared,
  systemName,
} from '#ks/lib/design/css.mts';
import { cssText, referenceIn, resolvedText } from '#ks/lib/design/dtcg.mts';
import { sumCss, sumOf } from '#ks/lib/design/sums.mts';

const HEADER =
  '/* Generated from design/kinscape.tokens.json by `npm run tokens`. Do not edit. */';

const referenceOf = (token: TransformedToken): string | undefined =>
  referenceIn(token.original.$value);

/** A `scale` step is no output: a token that refers to one gets its value (#1197 D5, D10). */
const isStep = ({ path }: TransformedToken): boolean => path[0] === 'scale';

/** A `map` token goes to the CSS only if HTML markers draw with it too. */
const inCss = (token: TransformedToken): boolean =>
  !isStep(token) && (token.path[0] !== 'map' || isMapShared(token.path));

const cssValue = (token: TransformedToken): string => {
  const reference = referenceOf(token);
  const parts = sumOf(token.original);

  if (parts !== undefined) {
    return sumCss(parts);
  }

  if (reference !== undefined && !reference.startsWith('scale.')) {
    return `var(${cssName(reference.split('.'))})`;
  }

  return token.$type === 'fontFamily'
    ? fontStack(String(token.$value))
    : String(token.$value);
};

const BREAKPOINT_PROPS = ['size', 'line'] as const;

/**
 * One `@media` block for each breakpoint that a `type` role names in `$extensions.kinscape.breakpoints`
 * (NFR-06, #1206 plan D14). It re-sets the `size` and `line` properties of the role, so `var(--type-h1-size)` follows the viewport.
 */
const breakpointBlocks = (
  tokens: DtcgTree,
  queries: Record<string, string>
): string[] => {
  const blocks = new Map<string, string[]>();

  for (const [role, group] of Object.entries(
    (tokens.type ?? {}) as Record<string, DtcgTree>
  )) {
    const named = (
      group.$extensions as
        | {
            kinscape?: { breakpoints?: Record<string, Record<string, string>> };
          }
        | undefined
    )?.kinscape?.breakpoints;

    for (const [name, refs] of Object.entries(named ?? {})) {
      if (!Object.hasOwn(queries, name)) {
        throw new Error(`type.${role}: unknown breakpoint "${name}"`);
      }

      blocks.set(name, [
        ...(blocks.get(name) ?? []),
        ...BREAKPOINT_PROPS.map(prop => {
          const reference = referenceIn(refs[prop]);

          if (reference === undefined) {
            throw new Error(
              `type.${role}: breakpoint "${name}" needs a ${prop} reference`
            );
          }

          return `    --${systemName(['type', role, prop])}: ${resolvedText(tokens, reference)};`;
        }),
      ]);
    }
  }

  return [...blocks].flatMap(([name, lines]) => [
    `@media ${queries[name]} /* breakpoint: ${name} */ {`,
    '  :root {',
    ...lines,
    '  }',
    '}',
  ]);
};

const css =
  (tokens: DtcgTree, queries: Record<string, string>) =>
  ({ dictionary }: FormatFnArguments): string =>
    [
      HEADER,
      ':root {',
      ...dictionary.allTokens
        .filter(inCss)
        .map(token => `  --${token.name}: ${cssValue(token)};`),
      '}',
      ...breakpointBlocks(tokens, queries),
      '',
    ].join('\n');

/** A chip is regular off and bold on, and a mono caption takes the weight of its place, so these faces set no weight. */
const NO_WEIGHT = ['chip', 'chip-off', 'mono-caption'];

const camel = (name: string): string =>
  name.replaceAll(/-(\w)/g, (_, letter: string) => letter.toUpperCase());

const rule = (name: string, lines: string[]): string =>
  [`.${name} {`, ...lines.map(line => `  ${line};`), '}'].join('\n');

/** The two classes of a type role: `<role>`, a face with no tracking and no margin, and `<role>Text`, the whole style. */
const roleRules = (role: string, group: DtcgTree): string[] => {
  const value = (part: string) => `var(${cssName(['type', role, part])})`;
  const weight = `font-weight: ${value('weight')}`;
  const isMono =
    referenceIn((group.font as DtcgTree | undefined)?.$value) === 'font.mono';
  const face = (weights: string[]) => [
    `font-family: ${value('font')}`,
    `font-size: ${value('size')}`,
    ...(isMono ? ['font-variant-ligatures: none'] : []),
    ...weights,
  ];
  const line = `line-height: ${value('line')}`;

  return [
    rule(camel(role), [
      ...face(NO_WEIGHT.includes(role) ? [] : [weight]),
      line,
    ]),
    rule(`${camel(role)}Text`, [
      ...face([weight]),
      `letter-spacing: ${value('tracking')}`,
      line,
      'margin: 0',
    ]),
  ];
};

/** `type-face.module.css`: the classes of each `type` role, in file order. */
const typeFace = (tokens: DtcgTree) => (): string =>
  `${[
    HEADER,
    ...Object.entries((tokens.type ?? {}) as Record<string, DtcgTree>)
      .filter(([role]) => !role.startsWith('$'))
      .flatMap(([role, group]) => roleRules(role, group)),
  ].join('\n\n')}\n`;

/** The child tree of `at` under `key`, made empty if it is missing. */
const child = (at: Tree, key: string): Tree => {
  at[key] ??= {};

  return at[key] as Tree;
};

const put = (tree: Tree, path: string[], value: number | string): void => {
  const node = path.slice(0, -1).reduce<Tree>(child, tree);

  node[path.at(-1)!] = value;
};

/** The resolved value of a token: a `map` number as a number, else its CSS text. */
const resolvedValue = (token: TransformedToken): number | string =>
  token.path[0] === 'map' && token.$type === 'number'
    ? Number(token.$value)
    : String(token.$value);

/** The resolved tokens as a tree, in file order. */
const resolvedTree = ({ allTokens }: FormatFnArguments['dictionary']): Tree => {
  const tree: Tree = {};

  for (const token of allTokens.filter(step => !isStep(step))) {
    put(tree, token.path, resolvedValue(token));
  }

  return tree;
};

const TS_HEADER =
  '// Generated from design/kinscape.tokens.json by `npm run tokens`. Do not edit.';

const PX = /^(-?\d+(?:\.\d+)?)px$/;
const MS = /^(\d+(?:\.\d+)?)ms\b/;

/** The leaves of `node` that `pattern` reads, as numbers, in the shape of `node`. Empty groups go. */
const numbersIn = (node: Tree, pattern: RegExp): Tree => {
  const out: Tree = {};

  for (const [key, child] of Object.entries(node)) {
    if (typeof child === 'string') {
      const match = pattern.exec(child);

      if (match) {
        out[key] = Number(match[1]);
      }
    } else if (typeof child === 'object') {
      const inner = numbersIn(child, pattern);

      if (Object.keys(inner).length > 0) {
        out[key] = inner;
      }
    }
  }

  return out;
};

const constant = (name: string, value: Tree): string =>
  `export const ${name} = ${JSON.stringify(value, null, 2)} as const;`;

/** The contested-claim stripe as `rgba()` text, or no line when `map.hatch` is missing. */
const hatchLine = (resolved: Tree): string[] => {
  const hatch = (resolved.map as Tree | undefined)?.hatch as Tree | undefined;

  return hatch === undefined
    ? []
    : [
        `export const hatchLine = ${JSON.stringify(
          `rgba(${hexChannels(String(hatch.colour)).join(', ')}, ${hatch.opacity})`
        )};`,
      ];
};

/** `design/tokens.generated.ts`: one `as const` export for each group except `scale`, then its `px` lengths and `ms` durations as numbers, and `hatchLine`. */
const typescript =
  (queries: Record<string, string>) =>
  ({ dictionary }: FormatFnArguments): string => {
    const resolved = resolvedTree(dictionary);

    const exports = Object.entries(resolved).flatMap(([group, value]) => {
      const node = value as Tree;
      const unit = group === 'motion' ? MS : PX;
      const numbers = numbersIn(node, unit);
      const suffix = group === 'motion' ? 'Ms' : 'Px';

      return [
        constant(group, node),
        ...(Object.keys(numbers).length > 0
          ? [constant(`${group}${suffix}`, numbers)]
          : []),
      ];
    });

    const queryExport =
      Object.keys(queries).length > 0
        ? [constant('breakpointQuery', queries)]
        : [];

    return `${[TS_HEADER, ...exports, ...hatchLine(resolved), ...queryExport].join('\n\n')}\n`;
  };

/** `app/tokens.css`, `design/tokens.generated.ts` and `type-face.module.css` from the DTCG `tokens`, keyed by the destinations in `out`. */
export const buildTokens = async (
  tokens: DesignTokens,
  out: { css: string; ts: string; typeFace: string }
): Promise<Record<string, string>> => {
  const queries = queriesOf(tokens as DtcgTree);
  const dictionary = new StyleDictionary({
    hooks: {
      formats: {
        'kinscape/css': css(tokens as DtcgTree, queries),
        'kinscape/type-face': typeFace(tokens as DtcgTree),
        'kinscape/typescript': typescript(queries),
      },
      transforms: {
        'kinscape/css-text': {
          transform: token =>
            cssText({
              $type: token.$type,
              $value: token.$value,
              path: token.path,
            }),
          type: 'value',
        },
        'kinscape/name': {
          transform: token => systemName(token.path),
          type: 'name',
        },
      },
    },
    log: { verbosity: 'silent', warnings: 'disabled' },
    platforms: {
      kinscape: {
        files: [
          { destination: out.css, format: 'kinscape/css' },
          { destination: out.ts, format: 'kinscape/typescript' },
          { destination: out.typeFace, format: 'kinscape/type-face' },
        ],
        transforms: ['kinscape/name', 'kinscape/css-text'],
      },
    },
    tokens,
    usesDtcg: true,
  });

  const files = await dictionary.formatPlatform('kinscape');

  return Object.fromEntries(
    files.map(({ destination, output }) => [destination, String(output)])
  );
};
