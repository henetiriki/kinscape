/** The size check: each size in CSS and in inline `style` props. */

import ts from 'typescript';

import type {
  BoardStyle,
  DtcgTree,
  NumberLiteral,
  Size,
} from '#ks/lib/design/types.ts';

import {
  blank,
  declarations,
  fontPieces,
  keyOf,
  numbers,
  rulesFor,
  uncommented,
  withoutPassForms,
  withoutVars,
} from '#ks/lib/design/groups.mts';
import { localValues } from '#ks/lib/design/local.mts';
import {
  formText,
  isListedFor,
  listedReasons,
  passes,
  reasonFor,
} from '#ks/lib/design/reasons.mts';
import { numberLiterals } from '#ks/lib/design/ts-literals.mts';

type Found = { at: number; key: string; text: string };

/** A number with its sign, digits and unit. The unit can be any word, so the regex reads `100dvh` and `60ch`. */
const LENGTH =
  /(?<![\w.#])(?<!\w-)(?<sign>-?)(?<digits>\d*\.\d+|\d+)(?<unit>[a-z]+|%)?(?![\w%.])/g;

/** A unit that is no size: a share, an angle or a resolution. */
const NO_SIZE = /^(%|fr|deg|grad|rad|turn|x|dppx|dpi|dpcm)$/;

const VIEWPORT = /^(vw|vh|dvh)$/;
const TIME = /^m?s$/;
/** The properties that make a unitless number a size. */
const UNITLESS =
  /^(opacity|stroke-opacity|fill-opacity|z-index|font-weight|line-height|stroke-width)$/;

/** The properties whose number React writes without `px`, in a `.tsx` file and in a board's `h()` style. */
const REACT_UNITLESS = new RegExp(
  `^(${[
    'animation-iteration-count',
    'aspect-ratio',
    'border-image-outset',
    'border-image-slice',
    'border-image-width',
    'box-flex',
    'box-flex-group',
    'box-ordinal-group',
    'column-count',
    'columns',
    'fill-opacity',
    'flex',
    'flex-grow',
    'flex-negative',
    'flex-order',
    'flex-positive',
    'flex-shrink',
    'flood-opacity',
    'font-weight',
    'grid-area',
    'grid-column',
    'grid-column-end',
    'grid-column-span',
    'grid-column-start',
    'grid-row',
    'grid-row-end',
    'grid-row-span',
    'grid-row-start',
    'line-clamp',
    'line-height',
    'opacity',
    'order',
    'orphans',
    'scale',
    'stop-opacity',
    'stroke-dasharray',
    'stroke-dashoffset',
    'stroke-miterlimit',
    'stroke-opacity',
    'stroke-width',
    'tab-size',
    'widows',
    'z-index',
    'zoom',
  ].join('|')})$`
);
const TIMED = /^(transition|animation)/;
const SHADOW = /^(box|text)-shadow$/;

const TRANSLATE = /translate(?:[XYZ]|3d)?\(/g;

/** The text that holds only the arguments of `translate*()`, to the bracket that closes each. */
const translations = (text: string): string => {
  const out = [...blank(text)];

  for (const match of text.matchAll(TRANSLATE)) {
    const start = match.index + match[0].length;
    let depth = 1;
    let end = start;

    for (; end < text.length && depth > 0; end++) {
      depth += Number(text[end] === '(') - Number(text[end] === ')');
    }

    for (let at = start; at < end - 1; at++) out[at] = text[at];
  }

  return out.join('');
};

/** The factor of `N * 1px`, `N * 1rem` or another unit before the `1`, if the text before it ends in `N *`. A sign before `N` does not change the size. */
const FACTOR = /(?<![\w.%*])-?(?<factor>\d*\.\d+|\d+)\s*\*\s*$/;

/** The factor of `1px * N` after the `1px`. */
const AFTER = /^\s*\*\s*-?(?<factor>\d*\.\d+|\d+)(?![\w.%])/;

/** A keyword that sets a weight. The wide keywords (`inherit`, `unset` and the rest) pass. */
const WEIGHT_WORD = /(?<![\w-])(?:normal|bold|bolder|lighter)(?![\w-])/gi;

/** Each size of a value, and each keyword weight, that is not a pass form: `0`, a share, `100vw`, `* 1px`. */
const lengthsIn = (property: string, value: string): Found[] => {
  const timed = TIMED.test(property);
  const text = withoutVars(value);
  const scanned = property === 'transform' ? translations(text) : text;
  const passed = withoutPassForms(scanned);
  const words =
    property === 'font-weight'
      ? [...scanned.matchAll(WEIGHT_WORD)].map(match => ({
          at: match.index,
          key: match[0].toLowerCase(),
          text: match[0],
        }))
      : [];

  return [...words, ...numberLengths(property, scanned, passed, timed)];
};

const numberLengths = (
  property: string,
  scanned: string,
  passed: string,
  timed: boolean
): Found[] => {
  return [...scanned.matchAll(LENGTH)]
    .filter(({ groups }) => {
      const { digits, unit } = groups!;

      return (
        Number(digits) !== 0 &&
        (unit !== undefined || UNITLESS.test(property)) &&
        !NO_SIZE.test(unit ?? '') &&
        TIME.test(unit ?? '') === timed &&
        !(VIEWPORT.test(unit ?? '') && Number(digits) === 100)
      );
    })
    .flatMap((match): Found[] => {
      const { digits, unit = '' } = match.groups!;
      const before = scanned.slice(0, match.index);

      if (Number(digits) !== 1 || !/\*\s*$/.test(before)) {
        // `1px * N` is the size `Npx`.
        const after =
          Number(digits) === 1
            ? AFTER.exec(scanned.slice(match.index + match[0].length))
            : null;

        if (
          !after &&
          passed.slice(match.index, match.index + match[0].length).trim() === ''
        ) {
          return [];
        }

        return [
          after
            ? {
                at: match.index,
                key: keyOf(after.groups!.factor, unit),
                text: `${after.groups!.factor}${unit}`,
              }
            : { at: match.index, key: keyOf(digits, unit), text: match[0] },
        ];
      }

      // `N * 1px` is the size `Npx`.
      const factor = FACTOR.exec(before);

      return factor
        ? [
            {
              at: factor.index,
              key: keyOf(factor.groups!.factor, unit),
              text: `${factor.groups!.factor}${unit}`,
            },
          ]
        : [];
    });
};

/** The `var()` names of the tokens of a property's groups, by the key of their number. */
const tokenNames = (
  property: string,
  tokens: DtcgTree
): Map<string, string[]> => {
  const names = new Map<string, string[]>();

  for (const rule of rulesFor(property)) {
    if (rule.kind === 'colour' || rule.kind === 'shadow') continue;

    for (const { name, text } of rule.pick(tokens)) {
      for (const { key } of numbers(text, rule.kind === 'duration')) {
        names.set(key, [...(names.get(key) ?? []), name]);
      }
    }
  }

  return names;
};

const flat = (text: string) =>
  text.trim().replaceAll(/\s+/g, ' ').toLowerCase();

/** True for a whole shadow that equals a token. The literals check owns shadows. */
const isShadowToken = (property: string, value: string, tokens: DtcgTree) =>
  SHADOW.test(property) &&
  rulesFor(property).some(rule =>
    rule
      .pick(tokens)
      .some(({ text }) => flat(text) === flat(withoutVars(value)))
  );

type Part = {
  at: number;
} & Pick<Size, 'names' | 'property' | 'token' | 'value'>;

/** The sizes of one value with their offset in it, and the names of the tokens that each equals. */
const partsOf = (property: string, value: string, tokens: DtcgTree): Part[] => {
  if (property === 'font') return fontParts(value, tokens);

  const names = tokenNames(property, tokens);
  const whole = isShadowToken(property, value, tokens);

  return lengthsIn(property, value).map(found => ({
    at: found.at,
    names: whole ? [] : (names.get(found.key) ?? []),
    property,
    token: whole,
    value: found.text,
  }));
};

/** The weight, size and `/line` of a `font` shorthand, each read as its own property. */
const fontParts = (value: string, tokens: DtcgTree): Part[] =>
  fontPieces(value).flatMap(piece =>
    partsOf(piece.property, piece.text, tokens).map(part => ({
      ...part,
      at: piece.at + part.at,
    }))
  );

const lineAt = (text: string, offset: number) =>
  text.slice(0, offset).split('\n').length;

const cssSizes = (file: string, text: string, tokens: DtcgTree): Size[] => {
  const locals = new Set(
    localValues(text)
      .filter(value => isListedFor(value.reason, 'local'))
      .map(value => value.line)
  );
  const clean = uncommented(text);
  const make = (part: Part, line: number): Size => ({
    file,
    line,
    local: locals.has(line),
    names: part.names,
    property: part.property,
    token: part.token,
    value: part.value,
  });
  const values = declarations(text);
  const media = [...clean.matchAll(/@media(?<value>[^{]*)\{/g)].map(match => ({
    base: match.index + '@media'.length,
    property: '@media',
    value: match.groups!.value,
  }));

  return [...values, ...media].flatMap(({ base, property, value }) =>
    property === '@media'
      ? lengthsIn('@media', value).map(found =>
          make(
            {
              at: found.at,
              names: [],
              property,
              // A media query cannot read a `var()`, so a length that equals a breakpoint passes.
              token: tokenNames(property, tokens).has(found.key),
              value: found.text,
            },
            lineAt(clean, base + found.at)
          )
        )
      : partsOf(property, value, tokens).map(part =>
          make(part, lineAt(clean, base + part.at))
        )
  );
};

const kebab = (name: string) =>
  name.replaceAll(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);

/** The text of a literal that a style value is, or undefined for an expression. */
const literalOf = (node: ts.Expression): string | undefined => {
  if (ts.isNumericLiteral(node)) return node.text;

  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }

  return ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
    ? `-${node.operand.text}`
    : undefined;
};

const unwrap = (node: ts.Expression): ts.Expression =>
  ts.isAsExpression(node) ||
  ts.isSatisfiesExpression(node) ||
  ts.isParenthesizedExpression(node)
    ? unwrap(node.expression)
    : node;

/** Each object literal of a `style` attribute. */
const styleObjects = (root: ts.Node): ts.ObjectLiteralExpression[] => {
  const found: ts.ObjectLiteralExpression[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isJsxAttribute(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'style' &&
      node.initializer &&
      ts.isJsxExpression(node.initializer) &&
      node.initializer.expression
    ) {
      const value = unwrap(node.initializer.expression);

      if (ts.isObjectLiteralExpression(value)) found.push(value);
    }

    ts.forEachChild(node, visit);
  };

  visit(root);

  return found;
};

const styleSizes = (
  source: ts.SourceFile,
  file: string,
  tokens: DtcgTree
): Size[] =>
  styleObjects(source)
    .flatMap(object => object.properties)
    .flatMap(member => {
      if (
        !ts.isPropertyAssignment(member) ||
        !(ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
      ) {
        return [];
      }

      const literal = literalOf(unwrap(member.initializer));
      const name = member.name.text;
      const property = ts.isIdentifier(member.name) ? kebab(name) : name;

      if (literal === undefined) return [];

      const init = unwrap(member.initializer);
      const number =
        !ts.isStringLiteral(init) && !ts.isNoSubstitutionTemplateLiteral(init);
      const value =
        number && !REACT_UNITLESS.test(property) ? `${literal}px` : literal;
      const first =
        source.getLineAndCharacterOfPosition(member.initializer.getStart())
          .line + 1;

      return partsOf(property, value, tokens).map(part => ({
        file,
        line: first + value.slice(0, part.at).split('\n').length - 1,
        local: false,
        names: part.names,
        property: part.property,
        token: part.token,
        value: part.value,
      }));
    });

/** The JSX props that set a rendered size. */
const SIZE_PROPS = new Set(['height', 'iconSize', 'size', 'width', 'widths']);
const bindingNames = (name: ts.BindingName): string[] =>
  ts.isIdentifier(name)
    ? [name.text]
    : name.elements.flatMap(element =>
        ts.isOmittedExpression(element) ? [] : bindingNames(element.name)
      );

/** The `const` that a `.map()` callback around `node` reads, if it binds `name`. */
const mappedConst = (node: ts.Node, name: string): string | undefined => {
  for (let up = node.parent; up; up = up.parent) {
    if (
      (ts.isArrowFunction(up) || ts.isFunctionExpression(up)) &&
      ts.isCallExpression(up.parent) &&
      ts.isPropertyAccessExpression(up.parent.expression) &&
      up.parent.expression.name.text === 'map' &&
      ts.isIdentifier(up.parent.expression.expression) &&
      up.parameters.some(parameter =>
        bindingNames(parameter.name).includes(name)
      )
    ) {
      return up.parent.expression.expression.text;
    }
  }

  return undefined;
};

/** The initialiser of the nearest declaration of `name` in a block around `node`. */
const nearestInitialiser = (
  node: ts.Node,
  name: string
): ts.Expression | undefined => {
  for (let up = node.parent; up; up = up.parent) {
    if (!ts.isBlock(up) && !ts.isSourceFile(up)) continue;

    for (const statement of up.statements.filter(ts.isVariableStatement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (
          ts.isIdentifier(declaration.name) &&
          declaration.name.text === name &&
          declaration.initializer
        ) {
          return declaration.initializer;
        }
      }
    }
  }

  return undefined;
};

/** The name of a `name`, `name[key]` or `name.key` value, else undefined. */
const valueName = (node: ts.Node): string | undefined => {
  if (ts.isIdentifier(node)) return node.text;

  return (ts.isElementAccessExpression(node) ||
    ts.isPropertyAccessExpression(node)) &&
    ts.isIdentifier(node.expression)
    ? node.expression.text
    : undefined;
};

/** The number literals that the value of a size prop reads. */
const valueLiterals = (value: ts.Expression): NumberLiteral[] => {
  const node = unwrap(value);

  if (ts.isConditionalExpression(node)) {
    return [...valueLiterals(node.whenTrue), ...valueLiterals(node.whenFalse)];
  }

  const name = valueName(node);

  if (name !== undefined) {
    const mapped = mappedConst(node, name);
    const own =
      nearestInitialiser(node, name) ??
      (mapped === undefined ? undefined : nearestInitialiser(node, mapped));

    return own ? numberLiterals(own, true) : [];
  }

  return numberLiterals(node, true).filter(literal => literal.node === node);
};

/** The number literals of a JSX attribute, if it is a size prop. */
const attributeLiterals = (attribute: ts.JsxAttributeLike): NumberLiteral[] => {
  if (
    !ts.isJsxAttribute(attribute) ||
    !ts.isIdentifier(attribute.name) ||
    !SIZE_PROPS.has(attribute.name.text) ||
    !attribute.initializer
  ) {
    return [];
  }

  const initial = attribute.initializer;

  if (ts.isStringLiteral(initial)) return numberLiterals(initial, true);

  return ts.isJsxExpression(initial) && initial.expression
    ? valueLiterals(initial.expression)
    : [];
};

/** The size props of a component or an outer `<svg>`. */
const propSizes = (
  source: ts.SourceFile,
  file: string,
  tokens: DtcgTree
): Size[] => {
  const seen = new Set<string>();
  const found: Size[] = [];
  const read = (opening: ts.JsxOpeningLikeElement, insideSvg: boolean) => {
    const tag = opening.tagName.getText(source);

    if (!(/^[A-Z]/.test(tag) || (tag === 'svg' && !insideSvg))) return;

    for (const attribute of opening.attributes.properties) {
      const property = ts.isJsxAttribute(attribute)
        ? attribute.name.getText(source)
        : '';

      for (const literal of attributeLiterals(attribute)) {
        const key = `${property}:${literal.node.getStart()}`;

        if (seen.has(key)) continue;

        seen.add(key);

        found.push(
          ...partsOf(property, `${literal.text}px`, tokens).map(part => ({
            file,
            line:
              source.getLineAndCharacterOfPosition(literal.node.getStart())
                .line + 1,
            local: false,
            // A JSX literal cannot read a `var()`, so the message names no token.
            names: [],
            property: part.property,
            token: false,
            value: part.value,
          }))
        );
      }
    }
  };
  const visit = (node: ts.Node, insideSvg: boolean) => {
    if (ts.isJsxSelfClosingElement(node)) {
      read(node, insideSvg);
    } else if (ts.isJsxElement(node)) {
      read(node.openingElement, insideSvg);
      ts.forEachChild(node.openingElement.attributes, child =>
        visit(child, insideSvg)
      );
      node.children.forEach(child =>
        visit(
          child,
          insideSvg || node.openingElement.tagName.getText(source) === 'svg'
        )
      );

      return;
    }

    ts.forEachChild(node, child => visit(child, insideSvg));
  };

  visit(source, false);

  return found;
};

/** A read of `motionMs.<name>` or `motionMs['<name>']`. */
const isMotionRead = (node: ts.Node): boolean =>
  (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
  ts.isIdentifier(node.expression) &&
  node.expression.text === 'motionMs';

/** A product of a `motionMs` read and a number literal: the literal is a factor, not a delay. */
const isMotionFactor = (node: ts.Node): boolean =>
  ts.isBinaryExpression(node) &&
  node.operatorToken.kind === ts.SyntaxKind.AsteriskToken &&
  ((isMotionRead(node.left) && ts.isNumericLiteral(node.right)) ||
    (ts.isNumericLiteral(node.left) && isMotionRead(node.right)));

/** A member that names its key, so `memberInitialiser` can match it. */
const isNamedMember = (
  property: ts.ObjectLiteralElementLike
): property is ts.PropertyAssignment | ts.ShorthandPropertyAssignment =>
  ts.isPropertyAssignment(property) ||
  ts.isShorthandPropertyAssignment(property);

/** The initialiser of the member `name` of an object literal, or undefined if it has none. */
const memberInitialiser = (
  object: ts.ObjectLiteralExpression,
  name: string
): ts.Node | undefined => {
  const member = object.properties.find(
    property =>
      isNamedMember(property) &&
      (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) &&
      property.name.text === name
  );

  return member !== undefined && ts.isPropertyAssignment(member)
    ? member.initializer
    : member?.name;
};

/** The delay literals of `owner.name`: the member of the object that `owner` holds, else `owner`. */
const accessLiterals = (
  node: ts.PropertyAccessExpression,
  seen: ReadonlySet<string>
): NumberLiteral[] => {
  const owner = ts.isIdentifier(node.expression)
    ? node.expression.text
    : undefined;

  if (owner !== undefined && seen.has(owner)) return [];

  const object =
    owner === undefined ? undefined : nearestInitialiser(node, owner);

  if (object !== undefined && ts.isObjectLiteralExpression(object)) {
    const member = memberInitialiser(object, node.name.text);
    const next = new Set(seen).add(owner!);

    if (!object.properties.every(isNamedMember)) {
      return delayLiterals(object, next);
    }

    return member === undefined ? [] : delayLiterals(member, next);
  }

  return delayLiterals(node.expression, seen);
};

/** Each number literal that a timer delay holds, with the declarations of the names it reads. */
const delayLiterals = (
  node: ts.Node,
  seen: ReadonlySet<string> = new Set()
): NumberLiteral[] => {
  if (ts.isNumericLiteral(node)) return [{ node, text: node.text }];

  if (isMotionFactor(node)) return [];

  if (ts.isPropertyAccessExpression(node)) return accessLiterals(node, seen);

  if (ts.isIdentifier(node)) {
    const initialiser = seen.has(node.text)
      ? undefined
      : nearestInitialiser(node, node.text);

    return initialiser
      ? delayLiterals(initialiser, new Set(seen).add(node.text))
      : [];
  }

  return node.getChildren().flatMap(child => delayLiterals(child, seen));
};

/** The typed delay of each `setTimeout` and `setInterval` call. `0` and the factor of a `motionMs` read pass. */
const timerSizes = (source: ts.SourceFile, file: string): Size[] => {
  const found: Size[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      (node.expression.text === 'setTimeout' ||
        node.expression.text === 'setInterval') &&
      node.arguments.length > 1
    ) {
      const delay = node.arguments[1];

      for (const literal of delayLiterals(delay)) {
        if (Number(literal.text) === 0) continue;

        found.push({
          file,
          line:
            source.getLineAndCharacterOfPosition(literal.node.getStart()).line +
            1,
          local: false,
          // A delay cannot read a `var()`, so the message names no token.
          names: [],
          property: node.expression.text,
          token: false,
          value: `${literal.text}ms`,
        });
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(source);

  return found;
};

const tsxSizes = (file: string, text: string, tokens: DtcgTree): Size[] => {
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.TSX
  );
  const timers = timerSizes(source, file);

  // A `.ts` file draws no UI: only its timer delays are sizes.
  if (
    file.endsWith('.ts') ||
    !/\b(style|size|iconSize|width|height|widths)=/.test(text)
  ) {
    return timers;
  }

  return [
    ...styleSizes(source, file, tokens),
    ...propSizes(source, file, tokens),
    ...timers,
  ];
};

/** `text` split at each `;` that no `)` follows before the next `(`, so a `;` in `url(…)` stays. */
const splitDeclarations = (text: string): string[] => {
  const cuts: number[] = [];
  let next: string | undefined;

  // From the end, so each `;` knows the next bracket after it.
  for (let at = text.length - 1; at >= 0; at -= 1) {
    if (text[at] === '(' || text[at] === ')') next = text[at];
    if (text[at] === ';' && next !== ')') cuts.unshift(at);
  }

  return [-1, ...cuts].map((cut, index) =>
    text.slice(cut + 1, cuts[index] ?? text.length)
  );
};
const RULE = /(?<![^{}])([^{}]+)\{([^{}]*)\}/g;
const AT_MEDIA = /@media([^{]*)\{/g;
const FEATURE = /\(\s*([\w-]+)\s*:([^)]*)\)/g;

/** The `property: value` pairs of a style, as CSS text or as an object of `h()`. */
const pairsOf = (style: BoardStyle['style']): [string, string][] =>
  typeof style === 'string'
    ? splitDeclarations(style).flatMap(part => {
        const at = part.indexOf(':');

        return at < 0
          ? []
          : [[part.slice(0, at).trim(), part.slice(at + 1).trim()]];
      })
    : Object.entries(style).map(([name, value]) => {
        const property = kebab(name);

        return [
          property,
          typeof value === 'number' && !REACT_UNITLESS.test(property)
            ? `${value}px`
            : String(value),
        ];
      });

/** The pieces of a `font` shorthand as pairs. `keep` picks the properties. */
const piecePairs = (
  value: string,
  keep: (property: string) => boolean
): [string, string][] =>
  fontPieces(value)
    .filter(piece => keep(piece.property))
    .map(piece => [piece.property, piece.text]);

/** The weight of a `font` shorthand is a pair of its own, so a typed or keyword weight fails on a board. */
const notTokens = (label: string, pairs: [string, string][]): string[] =>
  pairs
    .flatMap(([property, value]): [string, string][] =>
      property === 'font'
        ? [
            [property, value],
            ...piecePairs(value, piece => piece === 'font-weight'),
          ]
        : [[property, value]]
    )
    .flatMap(([property, value]) =>
      lengthsIn(property, value).map(
        found => `${label}: ${property} ${found.text} is not a token`
      )
    );

/** The width at which a board style is cut in a message and in an `npm run sizes` line. */
export const STYLE_WIDTH = 60;

/** The first `STYLE_WIDTH` characters of a style as CSS text. */
const styleText = (style: BoardStyle['style']): string =>
  pairsOf(style)
    .map(([property, value]) => `${property}: ${value}`)
    .join('; ')
    .slice(0, STYLE_WIDTH);

/** The sizes of an element with a listed `data-own` that its reason does not pass. */
const ownProblems = (
  label: string,
  own: string,
  pairs: [string, string][]
): string[] =>
  pairs
    .flatMap(([property, value]) =>
      // A `font` shorthand gives its size and its `/line`: a reason passes the size, not the line.
      property === 'font'
        ? piecePairs(value, piece => piece !== 'font-weight')
        : [[property, value]]
    )
    .flatMap(([property, value]) =>
      lengthsIn(property, value).flatMap(found => {
        // Under `drawing`, `left` and `top` hold only a map point.
        if (own === 'drawing' && /^(left|top)$/.test(property)) {
          return [
            `${label}: ${property} ${found.text} is not a map point: use var(--point-x) or var(--point-y)`,
          ];
        }

        return passes(own, property, found.text)
          ? []
          : [
              `${label}: ${property} ${found.text} is outside data-own="${own}" (${formText(reasonFor(own)!)})`,
            ];
      })
    );

/**
 * The sizes of the styles that a board writes that are no pass form and no `var()`. An element
 * with a listed `data-own` reason passes only the sizes of its row and form.
 */
export const boardSizeProblems = (
  file: string,
  styles: BoardStyle[]
): string[] =>
  styles.flatMap(({ own, style, tag }) => {
    if (own !== undefined && isListedFor(own, 'board')) {
      return ownProblems(
        `${file}: ${tag} style="${styleText(style)}"`,
        own,
        pairsOf(style)
      );
    }

    const reason =
      own === undefined
        ? []
        : [
            `${file}: ${tag} data-own="${own}" is not a listed reason: use ${listedReasons('board')}`,
          ];

    if (tag === 'style') {
      const clean = uncommented(String(style));

      return [
        ...reason,
        ...[...clean.matchAll(AT_MEDIA)].flatMap(([, condition]) =>
          notTokens(
            `${file}: <style> @media`,
            [...condition.matchAll(FEATURE)].map(([, name, value]) => [
              name,
              value.trim(),
            ])
          )
        ),
        ...[...clean.matchAll(RULE)].flatMap(([, selector, body]) =>
          notTokens(`${file}: <style> ${selector.trim()}`, pairsOf(body))
        ),
      ];
    }

    return [
      ...reason,
      ...notTokens(
        `${file}: ${tag} style="${styleText(style)}"`,
        pairsOf(style)
      ),
    ];
  });

/** A tracked file that the size check reads. */
export const isSizeFile = (path: string): boolean =>
  /\.module\.css$/.test(path) ||
  path === 'app/globals.css' ||
  (/\.tsx?$/.test(path) &&
    !/(^|\/)(__tests__|e2e)\//.test(path) &&
    !/\.(test|spec)\.tsx?$/.test(path));

/** Each size of a file that is not a pass form, with its status. `.css` is CSS, `.tsx` is a `style` prop. */
export const sizesIn = (
  file: string,
  text: string,
  tokens: DtcgTree
): Size[] =>
  file.endsWith('.css')
    ? cssSizes(file, text, tokens)
    : tsxSizes(file, text, tokens);

/** One line for each size that equals a token, and each size that is not a token and not a local value. */
export const offTokenProblems = (sizes: Size[]): string[] =>
  sizes.flatMap(size => {
    const at = `${size.file}:${size.line}: ${size.property}: ${size.value}`;

    if (size.token) return [];

    if (size.names.length > 0) {
      const uses = size.names.map(name => `var(${name})`).join(' or ');

      return [`${at} equals a token: use ${uses}`];
    }

    return size.local
      ? []
      : [
          `${at} is off the tokens: use a token (a spacing value takes one) or make it a local value with /* local: <reason> */`,
        ];
  });
