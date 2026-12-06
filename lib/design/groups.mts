/** What the literals check and the size check share: the property-to-group table and the CSS scan. */

import type { DtcgTree, Rule } from '#ks/lib/design/types.ts';

import { cssName, isMapShared } from '#ks/lib/design/css.mts';
import { isTree, stepText, tokenLeaves } from '#ks/lib/design/dtcg.mts';

/** A number with its unit. The key drops its sign, so `-8px` equals `8px`. */
const NUMBER =
  /(?<![\w.#])(?<!\w-)-?(?<digits>\d*\.\d+|\d+)(?<unit>px|em|rem|ms|s)?(?![\w%.])/g;

/** The CSS name and the text of each token of `group`, or of the tokens that `keep` takes by path. */
const texts = (
  tokens: DtcgTree,
  group: string,
  keep: (path: string[]) => boolean = () => true
): { name: string; text: string }[] => {
  const node = tokens[group];

  return isTree(node)
    ? tokenLeaves(node, [group])
        .filter(({ path }) => keep(path))
        .map(token => ({
          name: cssName(token.path),
          text: stepText(tokens, token),
        }))
    : [];
};

/** The `key` token of each `type` style: `type.<style>.<key>`. */
const field = (group: string, key: string) => (tokens: DtcgTree) =>
  texts(tokens, group, path => path.length === 3 && path[2] === key);

const whole = (group: string) => (tokens: DtcgTree) => texts(tokens, group);

/** The `map` tokens that hold an opacity (`opacity` and `*-opacity`) and that `app/tokens.css` writes. */
const mapOpacities = (tokens: DtcgTree) =>
  texts(
    tokens,
    'map',
    path => /(^|-)opacity$/.test(path.at(-1)!) && isMapShared(path)
  );

/** The `motion` offsets: `press-offset` and `rise-offset`. */
const motionOffsets = (tokens: DtcgTree) =>
  texts(tokens, 'motion', path => path.at(-1)!.endsWith('-offset'));

/** The `map` tokens that hold a line width (a last key `width` or `*-width`, not `max-width`) and that `app/tokens.css` writes. */
const mapWidths = (tokens: DtcgTree) =>
  texts(
    tokens,
    'map',
    path =>
      path.at(-1) !== 'max-width' &&
      (path.at(-1) === 'width' || path.at(-1)!.endsWith('-width')) &&
      isMapShared(path)
  );

const UNDERLINE_OFFSET = /^text-underline-offset$/;
const SPACE_PROPERTY =
  /^(gap|row-gap|column-gap|padding|margin|inset|top|right|bottom|left)(-|$)/;

const RULES: [RegExp, Rule][] = [
  [
    /^text-decoration-thickness$/,
    { kind: 'number', pick: tokens => texts(tokens, 'border') },
  ],
  [UNDERLINE_OFFSET, { kind: 'number', pick: whole('space') }],
  [
    /^stroke-width$/,
    {
      kind: 'number',
      pick: tokens => [...texts(tokens, 'border'), ...mapWidths(tokens)],
    },
  ],
  [/^border(-[a-z]+)*-radius$/, { kind: 'number', pick: whole('radius') }],
  [/^(box|text)-shadow$/, { kind: 'shadow', pick: whole('shadow') }],
  [/^z-index$/, { kind: 'number', pick: whole('z') }],
  [/^(transition|animation)/, { kind: 'duration', pick: whole('motion') }],
  [/^font-size$/, { kind: 'number', pick: field('type', 'size') }],
  [/^line-height$/, { kind: 'number', pick: field('type', 'line') }],
  [/^letter-spacing$/, { kind: 'number', pick: field('type', 'tracking') }],
  [/^font-weight$/, { kind: 'number', pick: field('type', 'weight') }],
  [SPACE_PROPERTY, { kind: 'number', pick: whole('space') }],
  [
    /^(width|height|min-|max-|flex-basis|block-size|inline-size)/,
    { kind: 'number', pick: whole('size') },
  ],
  [/^outline(-width|-offset)?$/, { kind: 'number', pick: whole('focus') }],
  [
    /^border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-width)?$/,
    {
      kind: 'number',
      pick: tokens => [
        ...texts(tokens, 'border'),
        ...texts(tokens, 'focus', path => path.at(-1) === 'width'),
      ],
    },
  ],
  [/^opacity$/, { kind: 'number', pick: mapOpacities }],
  [/^(transform|translate)$/, { kind: 'number', pick: motionOffsets }],
  [/^@media$/, { kind: 'number', pick: whole('breakpoint') }],
  [
    /^(color|background|border|outline|fill|stroke)(-|$)/,
    {
      kind: 'colour',
      pick: tokens => [...texts(tokens, 'colour'), ...texts(tokens, 'map')],
    },
  ],
];

/** Each rule of a property. A property can match more than one: `outline` takes a width and a colour. */
export const rulesFor = (property: string): Rule[] =>
  RULES.filter(([pattern]) => pattern.test(property)).map(([, rule]) => rule);

/** The px of 1rem: the browser default root text size. */
export const REM_PX = 16;

/** The key of a number: a duration in seconds becomes milliseconds, so `0.12s` equals `120ms`. A rem length becomes px (1rem is 16px), so `16px` equals `1rem`. */
export const keyOf = (digits: string, unit = '') => {
  if (unit === 's') return `${Number((Number(digits) * 1000).toFixed(6))}ms`;
  if (unit === 'rem')
    return `${Number((Number(digits) * REM_PX).toFixed(6))}px`;

  return `${Number(digits)}${unit}`;
};

export const numbers = (text: string, durations: boolean) =>
  [...text.matchAll(NUMBER)]
    .filter(match => durations === /^m?s$/.test(match.groups?.unit ?? ''))
    .filter(match => Number(match.groups?.digits) !== 0)
    .map(match => ({
      at: match.index,
      key: keyOf(match.groups!.digits, match.groups?.unit),
      text: match[0],
    }));

export const blank = (text: string) => text.replaceAll(/[^\n]/g, ' ');

/** The text of `css` with each comment blanked. */
export const uncommented = (css: string) =>
  css.replaceAll(/\/\*[\s\S]*?\*\//g, blank);

/** The end of the bracket that the `(` at `open` starts. */
const closeOf = (text: string, open: number): number => {
  let depth = 0;
  let end = open;

  for (; end < text.length; end++) {
    depth += Number(text[end] === '(') - Number(text[end] === ')');
    if (depth === 0) break;
  }

  return end;
};

/** Blanks each `var()`. A literal that sits beside it in a `calc()` stays. */
export const withoutVars = (value: string): string => {
  let out = value;
  let from = out.indexOf('var(');

  while (from !== -1) {
    const end = closeOf(out, from + 3);

    out =
      out.slice(0, from) + blank(out.slice(from, end + 1)) + out.slice(end + 1);
    from = out.indexOf('var(', from + 1);
  }

  return out;
};

const UNITLESS_BEFORE = /(?<![\w.])-?(?:\d*\.\d+|\d+)(?![\w.%])(?=\s*[*/])/g;
const UNITLESS_AFTER = /(?<=[*/])(\s*)(?:\d*\.\d+|\d+)(?![\w.%])/g;
const ONE_BEFORE = /(?<![\w.])1(?:px|rem|em)(?=\s*\*)/g;
const ONE_AFTER = /(?<=\*)(\s*)1(?:px|rem|em)(?![\w.%])/g;
// An `_AFTER` match starts with the space after the operator, which stays.
const afterSpace = (match: string, space: string) =>
  space + blank(match.slice(space.length));
const PASS_FORMS = [
  [UNITLESS_BEFORE, blank],
  [UNITLESS_AFTER, afterSpace],
  [ONE_BEFORE, blank],
  [ONE_AFTER, afterSpace],
] as const;

/** Blanks the forms of a `calc()` or `round()` that hold no size: a unitless factor or divisor, a `1<unit>` beside a `*`, and the last argument of `round()`. */
export const withoutPassForms = (value: string): string => {
  let out = value;

  for (const name of ['calc(', 'round(']) {
    let from = out.indexOf(name);

    while (from !== -1) {
      const open = from + name.length - 1;
      const end = closeOf(out, open);
      let inner = out.slice(open + 1, end);

      if (name === 'round(') {
        const comma = inner.lastIndexOf(',') + 1;

        inner = inner.slice(0, comma) + blank(inner.slice(comma));
      } else {
        for (const [pattern, replace] of PASS_FORMS) {
          inner = inner.replaceAll(pattern, replace);
        }
      }

      out = out.slice(0, open + 1) + inner + out.slice(end);
      from = out.indexOf(name, from + 1);
    }
  }

  return out;
};

/** The words of a `font` shorthand with their offsets: a `/`, or a run of text that keeps each bracket whole. */
const fontWords = (value: string): { at: number; text: string }[] => {
  const text = uncommented(value);
  const words: { at: number; text: string }[] = [];
  let at = 0;

  while (at < text.length) {
    if (/\s/.test(text[at])) {
      at += 1;
    } else if (text[at] === '/') {
      words.push({ at, text: '/' });
      at += 1;
    } else {
      let end = at;

      while (end < text.length && !/[\s/]/.test(text[end])) {
        end = text[end] === '(' ? closeOf(text, end) + 1 : end + 1;
      }

      words.push({ at, text: text.slice(at, end) });
      at = end;
    }
  }

  return words;
};

const FONT_LENGTH = /^-?(\d*\.\d+|\d+)[a-z%]+$/;
const FONT_CALL = /^[a-z-]+\([\s\S]*\)$/;

/** The index of the size in a `font` shorthand with no `/`: the first length or function that is not a `var()`, else the first `var()`. */
const sizeWord = (words: { text: string }[]): number => {
  const first = words.findIndex(
    ({ text }) =>
      FONT_LENGTH.test(text) ||
      (FONT_CALL.test(text) && !text.startsWith('var('))
  );

  return first === -1
    ? words.findIndex(({ text }) => FONT_CALL.test(text))
    : first;
};

/**
 * The weight, size and line of a `font` shorthand, each with its offset in `value`. The size is the
 * word before a `/`, or the first length or function that is not a `var()`. A `var()` is the size
 * only when no other word fits. The line is the word after the `/`. The weight is a number of 3 or
 * 4 digits, or `bold`, `bolder` or `lighter`, before the size. `normal` is no weight here: it can
 * also set the style, the variant or the stretch.
 */
export const fontPieces = (
  value: string
): { at: number; property: string; text: string }[] => {
  const words = fontWords(value);
  const slash = words.findIndex(word => word.text === '/');
  const size = slash > 0 ? slash - 1 : sizeWord(words);

  if (size === -1) return [];

  const weight = words
    .slice(0, size)
    .findIndex(word => /^(\d{3,4}|bold|bolder|lighter)$/i.test(word.text));
  const line = slash > 0 ? words[slash + 1] : undefined;

  return [
    ...(weight === -1 ? [] : [{ ...words[weight], property: 'font-weight' }]),
    { ...words[size], property: 'font-size' },
    ...(line === undefined ? [] : [{ ...line, property: 'line-height' }]),
  ];
};

/** The properties that set a space: the `space` rules of `RULES`, and `outline-offset`. */
export const isSpacing = (property: string): boolean =>
  SPACE_PROPERTY.test(property) ||
  UNDERLINE_OFFSET.test(property) ||
  property === 'outline-offset';

/** Each declaration of `css` as its property, value, first line and the offset of its value. It blanks each comment. */
export const declarations = (css: string) => {
  const clean = uncommented(css);
  const found: {
    base: number;
    first: number;
    property: string;
    value: string;
  }[] = [];

  for (const match of clean.matchAll(
    /(?<=^|[{;}\n])[ \t]*(?<property>-{0,2}[a-z][a-z-]*)[ \t]*:(?<value>[^;{}]*)(?=[;}]|$)/g
  )) {
    const start = match.index + match[0].length - match.groups!.value.length;

    found.push({
      base: start,
      first: clean.slice(0, start).split('\n').length,
      property: match.groups!.property,
      value: match.groups!.value,
    });
  }

  return found;
};
