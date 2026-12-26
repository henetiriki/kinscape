import type { Page } from '@playwright/test';

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { format, resolveConfig } from 'prettier';

import type { BoardStyle } from '#ks/lib/design/types.ts';
import type {
  CanvasExport,
  CanvasSnapshot,
  DesignExportDeps,
  RootHelpers,
  StyleHelpers,
  StyleSelector,
  ValueHelpers,
} from '#ks/scripts/types.ts';

export const BOARD_DIR = 'design/canvas/project';
const EXPORT_FILE = 'design/canvas/export.json';
const SOURCE_DIR = 'design/source';
const ICON_PATH = '../../app/icon0.svg';

const FORBIDDEN = [
  'var(',
  'calc(',
  '<script',
  'x-import',
  '{{',
  '_blob',
  'http://',
  'https://',
  '.dc.html',
  '@import',
];

/**
 * Functions the colour check can read. Any other in CSS or an attribute fails, so a colour
 * syntax missing from this file (`hsl()`, `color-mix()`, `url()` to a file) can't pass.
 */
const FUNCTIONS = new Set(
  'linear-gradient minmax radial-gradient repeat repeating-linear-gradient rgb rgba rotate scale translate translatex translatey'.split(
    ' '
  )
);

/** CSS colour keywords, system colours and Chromium's `-webkit-` colours. */
const COLOUR_KEYWORDS = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen accentcolor accentcolortext activetext buttonborder buttonface buttontext canvas canvastext field fieldtext graytext highlight highlighttext linktext mark marktext selecteditem selecteditemtext visitedtext activeborder activecaption appworkspace buttonhighlight buttonshadow captiontext inactiveborder inactivecaption inactivecaptiontext infobackground infotext menutext scrollbar threeddarkshadow threedface threedhighlight threedlightshadow threedshadow window windowframe windowtext background menu -webkit-activelink -webkit-focus-ring-color -webkit-link -webkit-text`.split(
    ' '
  )
);

/**
 * Everything the browser reads as CSS or attributes, not page text: the values in `style`
 * attributes and `<style>` blocks, and every other attribute. Either quote: Chromium writes
 * double quotes, but Prettier switches to single quotes where the value holds more of them.
 */
const MARKUP =
  /\s([\w:-]+)=(?:"([^"]*)"|'([^']*)')|<style[^>]*>([\s\S]*?)<\/style>/gi;
/** The text between braces (and the end of a block). */
const BRACE_RUNS = /([^{}]*)([{}]?)/g;
const CSS_VALUE = /(?<![a-z-])[a-z-]+\s*:([^;{}]*)/gi;
/** Attributes that hold text or a reference, never a colour. Any other is read, so one missing here can only fail the export. */
const TEXT_ATTRIBUTES = new Set([
  'alt',
  'class',
  'content',
  'for',
  'href',
  'id',
  'label',
  'lang',
  'name',
  'placeholder',
  'role',
  'title',
  'type',
  'value',
]);
const isTextAttribute = (name: string): boolean =>
  /^(?:aria|data)-[\w-]+$/.test(name) || TEXT_ATTRIBUTES.has(name);

const cssValues = (css: string): string[] =>
  [...css.matchAll(CSS_VALUE)].map(([, value]) => String(value));

const markupValues = (html: string): string[] =>
  [...html.matchAll(MARKUP)].flatMap(([, name, double, single, block]) => {
    if (block !== undefined) {
      // A run before `{` is a selector, except any declarations before its last `;`
      // (those sit beside a nested rule).
      return [...block.matchAll(BRACE_RUNS)].flatMap(([, run, brace]) => {
        const text = String(run);

        return cssValues(
          brace === '{' ? text.slice(0, text.lastIndexOf(';') + 1) : text
        );
      });
    }

    const value = String(double ?? single);

    if (name === 'style') {
      return cssValues(value);
    }

    return isTextAttribute(String(name)) ? [] : [value];
  });

// The forms of an SVG paint after its `url(#…)`. Only a word fills group 1.
const PAINTS = [
  /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i,
  /^rgba?\([^)]*\)$/i,
  /^([\w-]+)?$/,
];

/**
 * Attributes the browser reads as a colour, the values the check can read in each, and the
 * words that add no colour. SVG attributes take CSS colours. The legacy HTML ones (and SVG
 * `color`, to be safe) make a colour of any other text, such as `none`, `rgb()` or 8-digit hex.
 */
const COLOUR_ATTRIBUTES: [
  RegExp,
  (value: string) => null | RegExpExecArray,
  Set<string>,
][] = [
  [
    /\s(?:fill|stroke|stop-color|flood-color|lighting-color)=(?:"([^"]*)"|'([^']*)')/gi,
    // An SVG paint: a hex colour, an `rgb()`, a word or nothing, with an optional `url(#…)` before it.
    value => {
      const paint = value.trim().replace(/^url\(#[\w-]+\)\s*/i, '');

      return (
        PAINTS.map(form => form.exec(paint)).find(match => match !== null) ??
        null
      );
    },
    new Set(['currentcolor', 'inherit', 'none', 'transparent']),
  ],
  [
    /\s(?:alink|bgcolor|bordercolor|color|link|text|vlink)=(?:"([^"]*)"|'([^']*)')/gi,
    value => /^\s*(?:#(?:[0-9a-f]{6}|[0-9a-f]{3})|([\w-]+))\s*$/i.exec(value),
    new Set(['transparent']),
  ],
];

const unreadableColours = (html: string): string[] =>
  COLOUR_ATTRIBUTES.flatMap(([attribute, readable, plain]) =>
    [...html.matchAll(attribute)]
      .filter(([, double, single]) => {
        const match = readable(String(double ?? single));
        const word = match?.[1]?.toLowerCase();

        return (
          !match ||
          (word !== undefined && !plain.has(word) && !COLOUR_KEYWORDS.has(word))
        );
      })
      .map(([text]) => `${text.trim()} cannot be read as a colour`)
  );

/**
 * `url(#` or a word before `(`. A word starts only at the start of a run, so the regex reads a
 * long run with no `(` (a base64 `src`) once. A leading digit or `_` is not part of the name.
 */
const FUNCTION_CALL = /url\(#|(?<![\w-])([\w-]+)\(/gi;
const RGB_FUNCTION = /rgba?\([^)]*\)/gi;
const RGB_INTEGERS = /^rgba?\(\s*\d+[ ,]+\d+[ ,]+\d+(?:[^\d)][^)]*)?\)$/i;

const HEX_COLOUR = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})\b/gi;
const RGB_COLOUR = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[^\d)][^)]*)?\)/gi;

export const readCanvasExport = (root: string): CanvasExport =>
  JSON.parse(readFileSync(join(root, EXPORT_FILE), 'utf8')) as CanvasExport;

/**
 * The snapshot names that the arguments pick: each plain argument is a name, and `--board <file>`
 * adds each snapshot of that board. No argument gives no name, which exports every snapshot.
 * A `--board` with no file after it throws: it must not fall back to the full export.
 */
export const pickNames = (canvas: CanvasExport, args: string[]): string[] =>
  args.flatMap((arg, index) => {
    if (arg === '--board' && index === args.length - 1) {
      throw new Error('--board needs a board file');
    }

    if (args[index - 1] === '--board') {
      const names = canvas.snapshots
        .filter(({ file }) => file === arg)
        .map(({ name }) => name);

      if (names.length === 0) {
        throw new Error(`No snapshot of board: ${arg}`);
      }

      return names;
    }

    return arg === '--board' ? [] : [arg];
  });

/** Where each board link in a snapshot goes: the board's first snapshot without props or state. */
export const linkMap = (canvas: CanvasExport): Record<string, string> => {
  const links: Record<string, string> = {};

  for (const { file, name, props, state } of canvas.snapshots) {
    if (!props && !state) {
      links[file] ??= `${name}.html`;
    }
  }

  for (const [file, name] of Object.entries(canvas.links)) {
    links[file] = `${name}.html`;
  }

  return links;
};

/**
 * The board as Chromium loads it: local fonts and icon, the board helpers from the repo file,
 * and no canvas `support.js`. With a
 * `system`, its tokens and scripts load from files, React 18 first, and its CSS is a `<style>`
 * the page can read (a `file:` stylesheet is cross-origin to a `file:` page).
 */
export const prepare = (
  html: string,
  icon: string,
  urls: {
    fonts: string;
    helpers: string;
    icon: string;
    system?: { css: string; design: string; react: string; reactDom: string };
  }
): string => {
  const page = html
    .replace(/<link[^>]+fonts\.(?:googleapis|gstatic)[^>]*>/g, '')
    .replace(
      '<script src="./support.js"></script>',
      () => `<link rel="stylesheet" href="${urls.fonts}">`
    )
    .replace(
      '<script src="./board-helpers.js"></script>',
      () => `<script src="${urls.helpers}"></script>`
    )
    .replaceAll(icon, () => urls.icon);
  const { system } = urls;

  return system === undefined
    ? page
    : page
        .replace(
          '<link rel="stylesheet" href="ds/kinscape/components/bundle.css">',
          () => `<style data-bundle>${system.css}</style>`
        )
        .replace(
          '<script src="ds/kinscape/components/bundle.js"></script>',
          () =>
            `<script src="${system.react}"></script><script src="${system.reactDom}"></script><script src="${system.design}components/bundle.js"></script>`
        )
        .replaceAll('"ds/kinscape/', () => `"${system.design}`);
};

/** The page's HTML with the icon and board links pointing at repo files. */
export const finish = (
  html: string,
  iconUrl: string,
  links: Record<string, string>
): string =>
  html
    .replaceAll(iconUrl, () => ICON_PATH)
    .replace(/href="([\w-]+\.dc\.html)"/g, (match, file: string) =>
      file in links ? `href="${links[file]}"` : match
    );

/** The `r,g,b` of a 3, 4, 6 or 8 digit hex colour. */
const hexRgb = (hex: string): string => {
  const digits = hex.length === 4 ? hex.slice(0, 3) : hex.slice(0, 6);
  const full = digits.length === 3 ? digits.replace(/./g, '$&$&') : digits;

  return [0, 2, 4].map(at => parseInt(full.slice(at, at + 2), 16)).join(',');
};

/**
 * Each hex and `rgb()` colour of `text`, in order. A `#` inside an `rgb()` belongs to the `rgb()`.
 * The hex scan reads each `rgb()` as a run of `z`. That run holds no `#`, and it ends a hex as `rgb` does.
 */
const colours = (text: string) =>
  [
    ...[...text.matchAll(RGB_COLOUR)].map(match => ({
      at: match.index,
      rgb: match.slice(1, 4).map(Number).join(','),
      text: match[0],
    })),
    ...[
      ...text
        .replace(RGB_COLOUR, found => 'z'.repeat(found.length))
        .matchAll(HEX_COLOUR),
    ].map(match => ({
      at: match.index,
      rgb: hexRgb(match[1]),
      text: match[0],
    })),
  ]
    .sort((a, b) => a.at - b.at)
    .map(({ rgb, text }) => ({ rgb, text }));

/** Every colour in `design/kinscape.tokens.json`, as `r,g,b`. */
export const tokenColours = (tokensJson: string): Set<string> =>
  new Set(colours(tokensJson).map(({ rgb }) => rgb));

/** What keeps a snapshot from being self-contained and on-token; empty when it is. */
export const snapshotProblems = (
  html: string,
  tokens: Set<string>
): string[] => [
  ...FORBIDDEN.filter(text => html.includes(text)).map(
    text => `contains ${text}`
  ),
  ...new Set([
    ...[...html.matchAll(RGB_FUNCTION)]
      .map(([text]) => text)
      .filter(text => !RGB_INTEGERS.test(text))
      .map(text => `${text} cannot be read as a colour`),
    ...unreadableColours(html),
    ...colours(html)
      .filter(({ rgb }) => !tokens.has(rgb))
      .map(({ text }) => `${text} is not in design/kinscape.tokens.json`),
    ...markupValues(html).flatMap(value => [
      ...[...value.matchAll(FUNCTION_CALL)]
        .map(([, run]) => run?.replace(/^[\d_]+/, ''))
        .filter(
          name =>
            name !== undefined &&
            name !== '' &&
            !FUNCTIONS.has(name.toLowerCase()) &&
            !FORBIDDEN.includes(`${name}(`)
        )
        .map(name => `uses ${name}(), which the colour check cannot read`),
      ...[...value.matchAll(/(?<![\w#.%-])-?[a-z][\w-]*(?![\w(-])/gi)]
        .map(([word]) => word)
        .filter(word => COLOUR_KEYWORDS.has(word.toLowerCase()))
        .map(word => `${word} is not in design/kinscape.tokens.json`),
      ...(value.includes('\\')
        ? [
            `${value.trim()} uses a CSS escape, which the colour check cannot read`,
          ]
        : []),
    ]),
  ]),
];

type Component = new (props: Scope) => {
  renderVals: () => Scope;
  state: Scope;
};

type PropsElement = { props?: Scope } & Element;

type ReactWindow = {
  React: {
    createElement: (
      component: unknown,
      props: unknown,
      ...children: unknown[]
    ) => unknown;
  };
};

type Scope = Record<string, unknown>;

type TemplateHelpers = {
  fillAttributes: (element: Element, scope: Scope) => void;
  importProps: (element: Element, scope: Scope) => Scope;
} & TemplateReaders;

type TemplateReaders = {
  bound: (element: Element, name: string, scope: Scope) => unknown;
  fill: (text: string, scope: Scope) => string;
  read: (scope: Scope, path: string) => unknown;
  whole: (text: string) => null | string;
};

/**
 * Runs in the page, before `defineTemplateFillers`: puts `kinscapeTemplate` on `window`, the
 * helpers that read `{{…}}` bindings and fill the text of one element. Playwright
 * sends one function, so the later steps read the helpers from `window`. Uses nothing from the
 * module.
 */
export const defineTemplateHelpers = (): void => {
  const read = (scope: Scope, path: string): unknown => {
    const trimmed = path.trim();

    if (trimmed === 'true' || trimmed === 'false') {
      return trimmed === 'true';
    }

    return trimmed
      .split('.')
      .reduce<unknown>(
        (value, key) => (value == null ? undefined : (value as Scope)[key]),
        scope
      );
  };
  const whole = (text: string) =>
    /^\s*\{\{([^}]+)\}\}\s*$/.exec(text)?.[1] ?? null;
  const fill = (text: string, scope: Scope) =>
    text.replace(/(?<!\{)\{\{([^}]+)\}\}/g, (_match, path: string) => {
      const value = read(scope, path);

      return value == null ? '' : String(value);
    });
  const bound = (element: Element, name: string, scope: Scope) => {
    const path = whole(element.getAttribute(name) ?? '');

    if (path === null) {
      throw new Error(
        `<${element.tagName.toLowerCase()} ${name}> needs one {{…}} binding`
      );
    }

    return read(scope, path);
  };
  const helpers: TemplateReaders = { bound, fill, read, whole };

  Object.assign(window, { kinscapeTemplate: helpers });
};

/**
 * Runs in the page, after `defineTemplateHelpers`: adds the fillers of one element to
 * `kinscapeTemplate`. Uses nothing from the module.
 */
export const defineTemplateFillers = (): void => {
  const readers = (window as unknown as { kinscapeTemplate: TemplateReaders })
    .kinscapeTemplate;
  const { fill, read, whole } = readers;
  // A component's props are values, not text: `{{ }}` holes keep their type, and
  // `mountImports` reads them back. Kebab-case names become camelCase, except aria-* and data-*.
  const importProps = (element: Element, scope: Scope): Scope => {
    const props: Scope = {};

    for (const { name, value } of Array.from(element.attributes)) {
      if (name === 'component-from-global-scope' || name === 'style') {
        continue;
      }

      const path = whole(value);

      props[
        /^(?:aria|data)-/.test(name)
          ? name
          : name.replace(/-([a-z])/g, (_match, letter: string) =>
              letter.toUpperCase()
            )
      ] = path === null ? fill(value, scope) : read(scope, path);
    }

    return props;
  };
  const fillAttributes = (element: Element, scope: Scope): void => {
    for (const { name, value } of Array.from(element.attributes)) {
      if (!value.includes('{{')) {
        continue;
      }

      const path = whole(value);

      if (/^on[a-z]+$/.test(name)) {
        element.removeAttribute(name);
      } else if (path !== null && (name === 'checked' || name === 'disabled')) {
        if (read(scope, path)) {
          element.setAttribute(name, '');
        } else {
          element.removeAttribute(name);
        }
      } else {
        element.setAttribute(name, fill(value, scope));
      }
    }
  };

  Object.assign(readers, { fillAttributes, importProps });
};

/**
 * Runs in the page, after `defineTemplateFillers`: puts `kinscapeWalk` on `window`. It fills
 * the text, attributes, `sc-for`, `sc-if` and `x-import` of a node. Uses nothing from the module.
 */
export const defineTemplateWalk = (): void => {
  const { bound, fill, fillAttributes, importProps } = (
    window as unknown as { kinscapeTemplate: TemplateHelpers }
  ).kinscapeTemplate;
  // An `sc-for`: one filled copy of its content per item of its list.
  const repeat = (element: Element, scope: Scope): void => {
    const list = (bound(element, 'list', scope) || []) as unknown[];
    const as = element.getAttribute('as') || 'item';
    const fragment = document.createDocumentFragment();

    list.forEach((item, index) => {
      const wrap = document.createElement('div');

      wrap.innerHTML = element.innerHTML;
      walk(wrap, { ...scope, $index: index, [as]: item });
      fragment.append(...wrap.childNodes);
    });
    element.replaceWith(fragment);
  };
  const walkElement = (element: Element, scope: Scope): void => {
    const tag = element.tagName.toLowerCase();

    if (tag === 'sc-for') {
      repeat(element, scope);

      return;
    }

    if (tag === 'sc-if') {
      if (bound(element, 'value', scope)) {
        walk(element, scope);
        element.replaceWith(...element.childNodes);
      } else {
        element.remove();
      }

      return;
    }

    if (tag === 'x-import') {
      (element as { props?: Scope } & Element).props = importProps(
        element,
        scope
      );
    } else {
      fillAttributes(element, scope);
    }

    walk(element, scope);
  };
  const walk = (node: Node, scope: Scope): void => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (child.nodeValue?.includes('{{')) {
          child.nodeValue = fill(child.nodeValue, scope);
        }
      } else if (child instanceof Element) {
        walkElement(child, scope);
      }
    }
  };

  Object.assign(window, { kinscapeWalk: walk });
};

/**
 * Runs in the page, after `defineTemplateWalk`: fills the board's template (`{{…}}`, `sc-for`,
 * `sc-if`, `data-props` defaults) from its Component's `renderVals()`. Playwright sends only this
 * function's source, so it uses nothing from the module.
 */
export const fillTemplate = ({
  props,
  state,
}: {
  props: Scope;
  state: Scope;
}): void => {
  const template = document.querySelector('x-dc');
  const source = document.querySelector('script[data-dc-script]');

  if (!template || !source) {
    throw new Error('Not a canvas board: no <x-dc> or data-dc-script');
  }

  // The board's own script, run as a script element in a block so it leaves no globals;
  // it hands its Component back on the element.
  const run = document.createElement('script') as {
    component?: Component;
  } & HTMLScriptElement;

  run.textContent = `{
class DCLogic {
  constructor(props) { this.props = props || {}; this.state = this.state || {}; }
  setState(next) { Object.assign(this.state, next); }
}
${source.textContent}
document.currentScript.component = typeof Component === 'undefined' ? undefined : Component;
}`;
  document.body.append(run);

  const Board = run.component;

  if (!Board) {
    throw new Error('The board script defines no Component');
  }

  const definitions = JSON.parse(
    source.getAttribute('data-props') ?? '{}'
  ) as Record<string, object>;
  const merged: Scope = {};

  for (const [key, definition] of Object.entries(definitions)) {
    if (!key.startsWith('$') && 'default' in definition) {
      merged[key] = definition.default;
    }
  }

  const component = new Board({ ...merged, ...props });

  Object.assign(component.state, state);

  const helmet = template.querySelector('helmet');

  if (helmet) {
    document.head.append(...helmet.childNodes);
    helmet.remove();
  }

  (
    window as unknown as {
      kinscapeWalk: (node: Node, scope: Scope) => void;
    }
  ).kinscapeWalk(template, component.renderVals());
};

type Recorded = {
  /** The depth of the board functions that run now. */
  closure: number;
  /** The count of records that `boardStyles` returned. */
  mark: number;
  /** True until `boardStyles`: each call is the board's. */
  open: boolean;
  records: BoardStyle[];
  restore: () => void;
  /** A function that records the calls that `run` makes while it runs. */
  wrap: <T extends (...args: never[]) => unknown>(run: T) => T;
};

/**
 * Runs in the page, before `fillTemplate`. It records the style of each `React.createElement` call
 * that the board's `renderVals()` makes. It also records each `[style]` element and `<style>` block
 * in the HTML of a `drawn()` string. After `boardStyles`, it records only the calls of a board
 * function that `wrap` wraps: a component calls it while `mountImports` runs. `closureStyles` puts
 * `createElement` back. A board with no React records nothing. Uses nothing from the module, as
 * `fillTemplate`.
 */
export const recordBoardStyles = (): void => {
  const records: BoardStyle[] = [];
  const state = { closure: 0, open: true };
  // Wraps `createElement` and returns the call that puts it back.
  const wrap = (react: ReactWindow['React']): (() => void) => {
    const original = react.createElement;

    react.createElement = (type, props, ...children) => {
      if (!state.open && state.closure === 0) {
        return original.call(react, type, props, ...children);
      }

      const { dangerouslySetInnerHTML, style, ...rest } = (props ??
        {}) as Scope;
      const html = (dangerouslySetInnerHTML as { __html?: unknown } | undefined)
        ?.__html;

      if (style && typeof style === 'object') {
        records.push({
          own: rest['data-own'] as string | undefined,
          style: style as Record<string, number | string>,
          tag: typeof type === 'string' ? type : 'component',
        });
      }

      if (typeof html === 'string') {
        const box = document.createElement('template');

        box.innerHTML = html;

        for (const element of box.content.querySelectorAll('[style], style')) {
          records.push(
            element.localName === 'style'
              ? { style: String(element.textContent), tag: 'style' }
              : {
                  own: element.getAttribute('data-own') ?? undefined,
                  style: String(element.getAttribute('style')),
                  tag: element.localName,
                }
          );
        }
      }

      return original.call(react, type, props, ...children);
    };

    return () => {
      react.createElement = original;
    };
  };
  const react = (window as unknown as Partial<ReactWindow>).React;
  const recorded = Object.assign(state, {
    mark: 0,
    records,
    restore: react ? wrap(react) : () => undefined,
    wrap: <T extends (...args: never[]) => unknown>(run: T): T =>
      ((...args: never[]) => {
        state.closure += 1;

        try {
          return run(...args);
        } finally {
          state.closure -= 1;
        }
      }) as T,
  });

  Object.assign(window, { kinscapeRecorded: recorded });
};

/**
 * Runs in the page, after `fillTemplate` and before `mountImports`: stops the record of each call
 * that is not a board function's, and returns each style that the board writes. These are the
 * records of `recordBoardStyles`, each `[style]` element and each `<style>` block except the
 * bundle's. A component has not rendered yet.
 */
export const boardStyles = (): BoardStyle[] => {
  const recorded = (window as unknown as { kinscapeRecorded: Recorded })
    .kinscapeRecorded;
  const { records } = recorded;

  recorded.open = false;
  recorded.mark = records.length;

  return [
    ...records,
    ...Array.from(document.querySelectorAll('[style]'), element => ({
      own: element.getAttribute('data-own') ?? undefined,
      style: String(element.getAttribute('style')),
      tag: element.localName,
    })),
    ...Array.from(
      document.querySelectorAll('style:not([data-bundle])'),
      element => ({ style: String(element.textContent), tag: 'style' })
    ),
  ];
};

/**
 * Runs in the page, after `mountImports`: puts `createElement` back and returns the styles that a
 * board function made while a component called it. A component's own style is not one of them.
 */
export const closureStyles = (): BoardStyle[] => {
  const { mark, records, restore } = (
    window as unknown as { kinscapeRecorded: Recorded }
  ).kinscapeRecorded;

  restore();

  return records.slice(mark);
};

/**
 * Runs in the page, before `pageHtml`: puts `kinscapeValues` on `window`. Its `substitute` writes
 * each `var(--name)` of a text as the value that its element holds, or as its fallback if it holds
 * none. The element is `:root` by default. A custom property inherits, so an element also holds
 * the `:root` values, and a point such as `--point-x` that it sets on itself.
 * Uses nothing from the module.
 */
export const defineValueHelpers = (): void => {
  const substitute: ValueHelpers['substitute'] = (
    text,
    element = document.documentElement
  ) =>
    text.replace(
      /var\((--[\w-]+)(?:,([^()]*(?:\([^()]*\)[^()]*)*))?\)/g,
      (_match, name: string, fallback: string | undefined) => {
        const value = getComputedStyle(element).getPropertyValue(name).trim();

        if (value !== '') {
          return value;
        }

        if (fallback === undefined) {
          throw new Error(`${name} has no value on :root`);
        }

        return fallback.trim();
      }
    );

  Object.assign(window, { kinscapeValues: { substitute } });
};

/**
 * Runs in the page: the filled board as a snapshot, with scripts, links and `<x-dc>` gone,
 * `calc()` resolved and `fonts.css` loaded. Uses nothing from the module, as `fillTemplate`.
 */
export const pageHtml = (): string => {
  const title = document.querySelector('title');

  if (!title) {
    throw new Error('The board has no <title>');
  }

  document.querySelectorAll('script').forEach(node => node.remove());

  for (const wrapper of document.querySelectorAll('x-dc')) {
    wrapper.replaceWith(...wrapper.childNodes);
  }

  // A snapshot asks for no outside URL (check 8 of `snapshotProblems`), so an external link points to `#`.
  for (const link of document.querySelectorAll(
    '[href^="http://" i], [href^="https://" i]'
  )) {
    link.setAttribute('href', '#');
  }

  // Each `var(--name)` becomes the value that its element holds, then `calc()` below resolves what is left.
  const { substitute } = (window as unknown as { kinscapeValues: ValueHelpers })
    .kinscapeValues;

  for (const element of document.querySelectorAll('[style*="var("]')) {
    element.setAttribute(
      'style',
      substitute(String(element.getAttribute('style')), element)
    );
  }

  for (const block of document.querySelectorAll('style:not([data-root])')) {
    block.textContent = substitute(String(block.textContent));
  }

  // A control's wrapper goes; the one with a `style` places its slot, so it stays as a box.
  for (const wrapper of document.querySelectorAll('x-import')) {
    const placing = wrapper.getAttribute('style');
    const box = document.createElement('div');

    box.style.cssText = placing ?? '';
    box.append(...wrapper.childNodes);
    wrapper.replaceWith(...(placing === null ? box.childNodes : [box]));
  }

  for (const element of document.querySelectorAll<HTMLElement | SVGElement>(
    '[style]'
  )) {
    const { style } = element;

    for (let index = style.length - 1; index >= 0; index -= 1) {
      const property = style[index];

      if (style.getPropertyValue(property).includes('calc(')) {
        style.setProperty(
          property,
          getComputedStyle(element).getPropertyValue(property)
        );
      }
    }
  }

  // The links stay until here: `tokens.css` gives `:root` the values that `var()` reads.
  document.querySelectorAll('link, style[data-root]').forEach(n => n.remove());
  title.insertAdjacentHTML(
    'afterend',
    '<link rel="stylesheet" href="fonts.css">'
  );

  return `<!doctype html>\n${document.documentElement.outerHTML}\n`;
};

/**
 * Runs in the page, after `inlineStyles` and before `pageHtml`. Chromium keeps a percentage
 * `translate` (`calc(-100% - 14px)`) as calc() in the computed style, so this writes the px
 * that it moves the element. Uses nothing from the module, as `fillTemplate`.
 */
export const measureTranslates = (): void => {
  const TRANSLATE = /translate: calc\([^;]*\)/;

  for (const element of document.querySelectorAll<HTMLElement>(
    '[style*="translate: calc("]'
  )) {
    const placed = String(element.getAttribute('style'));
    const moved = element.getBoundingClientRect();

    element.setAttribute('style', placed.replace(TRANSLATE, 'translate: none'));

    const home = element.getBoundingClientRect();

    element.setAttribute(
      'style',
      placed.replace(
        TRANSLATE,
        `translate: ${moved.left - home.left}px ${moved.top - home.top}px`
      )
    );
  }
};

/**
 * Runs in the page, after `fillTemplate`: puts `kinscapeBuild` on `window`. It turns an
 * `<x-import>` into a React element from the global its `component-from-global-scope` names
 * (`KinScape.Button`), with the props `fillTemplate` kept and its content as children. An HTML
 * child becomes a React element too. `page.evaluate` sends one function, so `mountImports` reads
 * this one from `window`. Uses nothing from the module, as `fillTemplate`.
 */
export const defineBuilder = (): void => {
  const react = () => (window as unknown as ReactWindow).React;
  // The React prop of each HTML attribute that React names in another way.
  const PROP_NAMES = new Map(
    Object.entries({ class: 'className', for: 'htmlFor' })
  );

  const build = (element: Element): unknown => {
    const { props } = element as PropsElement;
    const path = String(element.getAttribute('component-from-global-scope'));
    const component = path
      .split('.')
      .reduce<unknown>(
        (value, key) =>
          value == null ? undefined : (value as Record<string, unknown>)[key],
        window
      );

    if (component == null) {
      throw new Error(`No component ${path}`);
    }

    return react().createElement(component, props, ...contents(element));
  };

  // An HTML element becomes a React element: `class` and `for` take React's names; `style` stays text.
  const markup = (element: Element): unknown => {
    const props: Record<string, unknown> = {};

    for (const { name, value } of Array.from(element.attributes)) {
      if (name === 'style') {
        // The attribute text stays as written: CSSOM empties a longhand of a shorthand with
        // `var()`, and `pageHtml` substitutes the `var()` later.
        props.ref = (node: Element | null) =>
          node?.setAttribute('style', value);
      } else {
        props[PROP_NAMES.get(name) ?? name] = value;
      }
    }

    return react().createElement(
      element.tagName.toLowerCase(),
      props,
      ...contents(element)
    );
  };

  const contents = (element: Element): unknown[] =>
    Array.from(element.childNodes).flatMap(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        // A single space between two elements inside markup separates inline words.
        const spaced =
          child.nodeValue === ' ' &&
          element.tagName !== 'X-IMPORT' &&
          child.previousSibling instanceof Element &&
          child.nextSibling instanceof Element;

        return child.nodeValue?.trim() || spaced ? [child.nodeValue] : [];
      }

      if (child instanceof Element) {
        if (child.tagName === 'X-IMPORT') {
          return [build(child)];
        }

        if (child.namespaceURI === 'http://www.w3.org/1999/xhtml') {
          return [markup(child)];
        }
      }

      throw new Error(
        `Unsupported <${child.nodeName.toLowerCase()}> inside <x-import>`
      );
    });

  Object.assign(window, { kinscapeBuild: build });
};

type PropFunction = {
  name: string;
  prototype?: { isReactComponent?: unknown };
};

/**
 * Runs in the page, after `recordBoardStyles`: puts `kinscapeClose` on `window`. It returns a value
 * with each board function wrapped, in plain objects, lists and the props of a React element (a
 * clone), so that the recorder reads the elements that a board function makes when a component
 * calls it. A component type stays as it is, because a component draws its own styles: a class, or
 * a function with a capital first letter. Uses nothing from the module, as `fillTemplate`.
 */
export const defineClosure = (): void => {
  const { kinscapeRecorded: recorded, React } = window as unknown as {
    kinscapeRecorded: Pick<Recorded, 'wrap'>;
    React?: { cloneElement: (element: unknown, props: unknown) => unknown };
  };
  const close = (value: unknown): unknown => {
    if (typeof value === 'function') {
      const { name, prototype } = value as PropFunction;

      return prototype?.isReactComponent !== undefined || /^[A-Z]/.test(name)
        ? value
        : recorded.wrap(value as () => unknown);
    }

    if (Array.isArray(value)) return value.map(close);

    if (value === null || typeof value !== 'object') return value;

    const { $$typeof, constructor, props } = value as {
      $$typeof?: symbol;
      constructor: unknown;
      props: unknown;
    };

    if ($$typeof === Symbol.for('react.element')) {
      return React!.cloneElement(value, close(props));
    }

    return constructor === Object && $$typeof === undefined
      ? Object.fromEntries(
          Object.entries(value).map(([key, item]) => [key, close(item)])
        )
      : value;
  };

  Object.assign(window, { kinscapeClose: close });
};

/**
 * Runs in the page, after `defineBuilder` and `defineClosure`: renders each top-level `<x-import>`
 * with `kinscapeBuild`. First it closes the props of each `<x-import>` with `kinscapeClose`. Uses
 * nothing from the module, as `fillTemplate`.
 */
export const mountImports = async (): Promise<void> => {
  const all = Array.from(document.querySelectorAll<Element>('x-import'));
  const imports = all.filter(
    element => element.parentElement?.closest('x-import') == null
  );

  if (imports.length === 0) {
    return;
  }

  const {
    kinscapeBuild: build,
    kinscapeClose: close,
    React,
    ReactDOM,
  } = window as unknown as {
    kinscapeBuild: (element: Element) => unknown;
    kinscapeClose?: (value: unknown) => unknown;
    React?: unknown;
    ReactDOM?: {
      createRoot: (container: Element) => { render: (tree: unknown) => void };
      flushSync: (run: () => void) => void;
    };
  };

  if (!React || !ReactDOM) {
    throw new Error('React 18 is not loaded');
  }

  if (close) {
    for (const element of all as PropsElement[]) {
      element.props = close(element.props) as PropsElement['props'];
    }
  }

  // Every tree is built before any content is cleared: a nested `<x-import>` is a child's source.
  const trees = imports.map(element => [element, build(element)] as const);

  for (const [element, tree] of trees) {
    element.textContent = '';
    ReactDOM.flushSync(() => ReactDOM.createRoot(element).render(tree));
  }

  // Effects that set state, such as the date field's first check, settle in a later frame.
  await new Promise(resolve => setTimeout(resolve, 50));
};

/**
 * Runs in the page, after `mountImports`: puts `kinscapeStyles` on `window`, the helpers that
 * `inlinePseudoStyles` and `inlineStyles` share. `page.evaluate` sends one function, so they read
 * the helpers from `window`, as `mountImports` reads `kinscapeBuild`. Uses nothing from the module.
 */
export const defineStyleHelpers = (): void => {
  // Each style rule of a sheet, with the rules inside a grouping rule (`@media`).
  const styleRules = (rules: CSSRuleList): CSSStyleRule[] =>
    Array.from(rules).flatMap(rule => [
      ...('selectorText' in rule ? [rule as CSSStyleRule] : []),
      ...('cssRules' in rule
        ? styleRules((rule as CSSGroupingRule).cssRules)
        : []),
    ]);

  // Each selector of a list as its base and its pseudo-element: a comma inside `:is()` or `[]`
  // does not split.
  const selectors = (list: string): StyleSelector[] => {
    const parts = [''];
    let depth = 0;

    for (const char of list) {
      depth += Number('(['.includes(char)) - Number(')]'.includes(char));

      if (char === ',' && depth === 0) {
        parts.push('');
      } else {
        parts[parts.length - 1] += char;
      }
    }

    return parts.map(part => {
      // This matches any selector: the pseudo-element part is optional.
      const [, base, pseudo] = /^(.*?)(::[\w-]+)?$/.exec(part.trim())!;

      return { base: base || '*', pseudo };
    });
  };

  // The value to write for a property, or nothing for one the snapshot leaves out.
  const written: StyleHelpers['written'] = (tokens, computed, name) => {
    // A static snapshot has no use for transitions or animations, and their names
    // (`transition-property: background`) would read as colours.
    if (/^(?:--|animation|transition)/.test(name)) {
      return undefined;
    }

    const value = computed.getPropertyValue(name);
    const side = /^border-(top|right|bottom|left)-color$/.exec(name);
    const undrawn =
      (side &&
        computed.getPropertyValue(`border-${side[1]}-width`) === '0px') ||
      (name === 'outline-color' &&
        computed.getPropertyValue('outline-style') === 'none');
    const rgb = [...value.matchAll(/\d+/g)]
      .slice(0, 3)
      .map(([digits]) => digits)
      .join(',');

    return undrawn && !tokens.includes(rgb)
      ? undefined
      : value.replaceAll('rgba(0, 0, 0, 0)', 'transparent');
  };

  // Chromium gives the element's own style for a `::-webkit-` pseudo-element. So a hidden probe
  // beside the element takes the declarations, and its computed style gives the values.
  const probed: StyleHelpers['probed'] = (element, declared, read) => {
    const box = document.createElement('span');
    const probe = box.appendChild(document.createElement('i'));

    box.style.display = 'none';
    probe.style.cssText = declared.map(({ cssText }) => cssText).join(';');
    element.after(box);

    try {
      return read(getComputedStyle(probe));
    } finally {
      box.remove();
    }
  };

  const helpers: StyleHelpers = { probed, selectors, styleRules, written };

  Object.assign(window, { kinscapeStyles: helpers });
};

/**
 * Runs in the page, after `mountImports`: puts `kinscapeRoot` on `window`, the two steps that
 * `inlineStyles` takes around the removal of the bundle. `page.evaluate` sends one function, so
 * `inlineStyles` reads them from `window`, as it reads `kinscapeStyles`. Uses nothing from the module.
 */
export const defineRootHelpers = (): void => {
  // Each custom property that the `:root` rules of a sheet declare.
  const rootNamesOf: RootHelpers['rootNamesOf'] = sheet =>
    Array.from(sheet.cssRules)
      .filter(
        (rule): rule is CSSStyleRule =>
          'selectorText' in rule &&
          (rule as CSSStyleRule).selectorText === ':root'
      )
      .flatMap(({ style }) =>
        Array.from(style)
          .filter(name => name.startsWith('--'))
          .map(name => [name, style.getPropertyValue(name).trim()] as const)
      );

  // `pageHtml` reads each `var()` from `:root` after the bundle is gone. A name that `:root` lacks
  // goes in `<style data-root>` until then.
  const keepRootNames: RootHelpers['keepRootNames'] = names => {
    const root = getComputedStyle(document.documentElement);
    const missing = names.filter(
      ([name]) => root.getPropertyValue(name).trim() === ''
    );

    if (missing.length > 0) {
      const block = document.createElement('style');

      block.dataset.root = '';
      const rules = missing.map(([name, value]) => `${name}:${value};`);

      block.textContent = `:root{${rules.join('')}}`;
      document.head.append(block);
    }
  };

  Object.assign(window, {
    kinscapeRoot: { keepRootNames, rootNamesOf } satisfies RootHelpers,
  });
};

/**
 * Runs in the page, after `defineStyleHelpers` and before `inlineStyles`, which drops the
 * stylesheet that the values here need. A pseudo-element has no `style` attribute. So the values
 * of its rules go in a `<style data-pseudo>` block, under a selector that names its element by a
 * `data-pseudo` number. The values follow the rules of `inlineStyles`.
 */
export const inlinePseudoStyles = (tokens: string[]): void => {
  const sheet =
    document.querySelector<HTMLStyleElement>('style[data-bundle]')?.sheet;
  const { probed, selectors, styleRules, written } = (
    window as unknown as { kinscapeStyles: StyleHelpers }
  ).kinscapeStyles;
  // The declarations of each pseudo-element of each element, in rule order.
  const found = new Map<HTMLElement, Map<string, CSSStyleDeclaration[]>>();

  for (const { selectorText, style } of sheet
    ? styleRules(sheet.cssRules)
    : []) {
    for (const { base, pseudo } of selectors(selectorText)) {
      for (const element of pseudo === undefined
        ? []
        : document.querySelectorAll<HTMLElement>('body *')) {
        if (element.matches(base)) {
          const own = found.get(element) ?? new Map();

          own.set(pseudo, [...(own.get(pseudo) ?? []), style]);
          found.set(element, own);
        }
      }
    }
  }

  const css = Array.from(document.querySelectorAll<HTMLElement>('body *'))
    .flatMap(element => {
      const own = found.get(element);

      return own ? [{ element, own }] : [];
    })
    .flatMap(({ element, own }, index) => {
      element.dataset.pseudo = String(index + 1);

      const rules = Array.from(own, ([pseudo, declared]) => {
        const values = (computed: CSSStyleDeclaration) =>
          [...new Set(declared.flatMap(style => Array.from(style)))]
            .map(name => [name, written(tokens, computed, name)])
            .filter(([, value]) => value !== undefined && value !== '')
            .map(([name, value]) => `${name}: ${value};`)
            .join(' ');

        return `[data-pseudo="${index + 1}"]${pseudo}{${
          pseudo.startsWith('::-webkit-')
            ? probed(element, declared, values)
            : values(getComputedStyle(element, pseudo))
        }}`;
      });

      // The snapshot check reads no `url()`, so a pseudo-element that needs one (a mask) stays out whole.
      return rules.filter(rule => !rule.includes('url('));
    });

  if (css.length > 0) {
    const block = document.createElement('style');

    block.dataset.pseudo = '';
    block.textContent = css.join('\n');
    document.head.append(block);
  }
};

/**
 * Runs in the page, after `inlinePseudoStyles`: the design system's CSS (the `<style data-bundle>`)
 * is dropped from the snapshot, so each element on the page takes the computed value of every
 * property a rule that matches it declares, `rgba(0, 0, 0, 0)` as `transparent`. It skips custom properties,
 * transitions, animations and states (`:hover`). It also skips a border colour that is not a token
 * (`tokens` holds `r,g,b` strings) where the border is 0px wide, and an outline colour that is not
 * a token where `outline-style` is `none` (Chromium keeps such an outline 3px wide). The browser
 * fills that colour with a default grey, or with black for a radio, that the author never set.
 */
export const inlineStyles = (tokens: string[]): void => {
  const bundle = document.querySelector<HTMLStyleElement>('style[data-bundle]');

  if (!bundle?.sheet) {
    if (document.querySelector('x-import')) {
      throw new Error('The board has <x-import> but no bundle <style>');
    }

    return;
  }

  const { selectors, styleRules, written } = (
    window as unknown as { kinscapeStyles: StyleHelpers }
  ).kinscapeStyles;
  const { keepRootNames, rootNamesOf } = (
    window as unknown as { kinscapeRoot: RootHelpers }
  ).kinscapeRoot;
  const elements = Array.from(document.querySelectorAll<HTMLElement>('body *'));
  // Phase 1: copy the computed value of each property that `style` declares on `element`.
  // A computed style is live. A write changes the layout: a grown flex item that the phase
  // writes first becomes the flex basis of its sibling.
  const read = (element: HTMLElement, style: CSSStyleDeclaration) => {
    const computed = getComputedStyle(element);

    return Array.from(style).flatMap(name => {
      const value = written(tokens, computed, name);

      return value === undefined ? [] : [{ element, name, value }];
    });
  };
  const values = styleRules(bundle.sheet.cssRules).flatMap(
    ({ selectorText, style }) =>
      // A selector with a pseudo-element belongs to `inlinePseudoStyles`.
      selectors(selectorText)
        .filter(({ pseudo }) => pseudo === undefined)
        .flatMap(({ base }) =>
          elements
            .filter(item => item.matches(base))
            .flatMap(element => read(element, style))
        )
  );

  // Phase 2: write the values.
  for (const { element, name, value } of values) {
    element.style.setProperty(name, value);
  }

  // The bundle gives the names (`--type-*`) that `:root` lacks. Read them before the bundle goes.
  const names = rootNamesOf(bundle.sheet);

  bundle.remove();
  keepRootNames(names);
};

/**
 * Runs in the page, after `inlineStyles` and before `pageHtml`. It keeps only the `clip` of the
 * viewport. The page moves into an inner box of the viewport size. The inner box sits at `-x`, `-y`
 * in an outer box of the clip size. The outer box hides the rest. Each value is px, so
 * `snapshotProblems` passes. The function uses nothing from the module, as `fillTemplate` does.
 */
export const clipPage = ({
  clip,
  viewport,
}: {
  clip: NonNullable<CanvasSnapshot['clip']>;
  viewport: CanvasSnapshot['viewport'];
}): void => {
  const outer = document.createElement('div');
  const inner = document.createElement('div');

  // The clip does not move an element with `position: fixed`. Its containing block is the viewport.
  for (const element of document.body.querySelectorAll('*')) {
    if (getComputedStyle(element).position === 'fixed') {
      throw new Error('The clip does not move an element with position: fixed');
    }
  }

  outer.style.cssText = `height: ${clip.height}px; overflow: hidden; width: ${clip.width}px;`;
  inner.style.cssText = `height: ${viewport.height}px; left: ${-clip.x}px; position: relative; top: ${-clip.y}px; width: ${viewport.width}px;`;
  inner.append(...document.body.childNodes);
  outer.append(inner);
  document.body.append(outer);
};

/** Whether a clip has a size and lies inside its viewport. */
const clipInside = ({ clip, viewport }: CanvasSnapshot): boolean =>
  clip === undefined ||
  (clip.x >= 0 &&
    clip.y >= 0 &&
    clip.width > 0 &&
    clip.height > 0 &&
    clip.x + clip.width <= viewport.width &&
    clip.y + clip.height <= viewport.height);

const fileUrl = (root: string, path: string) =>
  pathToFileURL(resolve(root, path)).href;

/**
 * The design system as a board that uses it loads it: the canvas copy, and React 18 from
 * `node_modules`. Its CSS is the text styles in `tokens.css` (`.h2`, `.label`), which a board
 * uses as classes, then the controls' own. The `@font-face` blocks stay out: the linked `tokens.css`
 * loads the fonts.
 */
export const designSystem = (root: string) => {
  const dir = 'design/canvas/project/ds/kinscape';
  const read = (file: string) => readFileSync(join(root, dir, file), 'utf8');

  return {
    css: `${read('tokens.css').replace(/@font-face\s*\{[^}]*\}/g, '')}\n${read('components/bundle.css')}`,
    design: `${fileUrl(root, dir)}/`,
    react: fileUrl(root, 'node_modules/react-18/umd/react.production.min.js'),
    reactDom: fileUrl(
      root,
      'node_modules/react-dom-18/umd/react-dom.production.min.js'
    ),
  };
};

/** A board uses the design system if it mounts a component or links its files. A linked file needs the canvas copy to load. */
export const usesDesignSystem = (board: string) =>
  board.includes('<x-import') || board.includes('"ds/kinscape/');

type RenderContext = {
  canvas: ReturnType<typeof readCanvasExport>;
  deps: DesignExportDeps;
  links: ReturnType<typeof linkMap>;
  root: string;
  tokenList: string[];
  urls: { fonts: string; helpers: string; icon: string };
};

/** The formatted HTML of one snapshot, as `deps.render` draws it. */
const renderSnapshot = async (
  snapshot: CanvasSnapshot,
  { canvas, deps, links, root, tokenList, urls }: RenderContext
): Promise<{ html: string; styles: BoardStyle[] }> => {
  const board = readFileSync(join(root, BOARD_DIR, snapshot.file), 'utf8');
  const target = join(root, SOURCE_DIR, `${snapshot.name}.html`);
  const rendered = await deps.render(
    prepare(board, canvas.icon, {
      ...urls,
      ...(usesDesignSystem(board) && {
        system: designSystem(root),
      }),
    }),
    snapshot,
    tokenList
  );

  return {
    html: await format(finish(rendered.html, urls.icon, links), {
      ...(await resolveConfig(target, { editorconfig: true })),
      filepath: target,
    }),
    styles: rendered.styles,
  };
};

/** Writes each output whose bytes differ from the file; returns their names. */
const writeChanged = (root: string, outputs: [string, string][]): string[] => {
  const changed: string[] = [];

  mkdirSync(join(root, SOURCE_DIR), { recursive: true });

  for (const [name, html] of outputs) {
    const target = join(root, SOURCE_DIR, `${name}.html`);

    if (!existsSync(target) || readFileSync(target, 'utf8') !== html) {
      writeFileSync(target, html);
      changed.push(name);
    }
  }

  return changed;
};

/** The lines that `seen` does not hold yet; it holds them after. */
const once = (seen: Set<string>, lines: string[]): string[] =>
  lines.filter(line => !seen.has(line) && seen.add(line));

/**
 * Exports the named snapshots (all when none are named) from the canvas copy into
 * `design/source/`; returns the ones whose bytes changed. Writes nothing if any fails a check.
 */
export const exportSnapshots = async (
  root: string,
  names: string[],
  deps: DesignExportDeps
): Promise<string[]> => {
  const canvas = readCanvasExport(root);
  const unknown = names.filter(
    name => !canvas.snapshots.some(snapshot => snapshot.name === name)
  );

  if (unknown.length > 0) {
    throw new Error(`No snapshot named: ${unknown.join(', ')}`);
  }

  const links = linkMap(canvas);
  const tokens = tokenColours(
    readFileSync(join(root, 'design/kinscape.tokens.json'), 'utf8')
  );
  const tokenList = [...tokens];
  const urls = {
    fonts: fileUrl(root, `${SOURCE_DIR}/fonts.css`),
    helpers: fileUrl(root, `${BOARD_DIR}/board-helpers.js`),
    icon: fileUrl(root, 'app/icon0.svg'),
  };
  const outputs: [string, string][] = [];
  const problems: string[] = [];
  const reported = new Set<string>();
  // Loaded here: the Playwright specs import this file, and they cannot load the size check's imports.
  const { boardSizeProblems } = await import('#ks/lib/design/sizes.mts');

  for (const snapshot of canvas.snapshots) {
    if (names.length > 0 && !names.includes(snapshot.name)) {
      continue;
    }

    if (!clipInside(snapshot)) {
      throw new Error(`${snapshot.name}: the clip is not inside the viewport`);
    }

    const { html, styles } = await renderSnapshot(snapshot, {
      canvas,
      deps,
      links,
      root,
      tokenList,
      urls,
    });

    // A board that two snapshots draw reports each size once.
    problems.push(
      ...once(reported, boardSizeProblems(snapshot.file, styles)),
      ...snapshotProblems(html, tokens).map(
        problem => `${snapshot.file} → ${snapshot.name}.html: ${problem}`
      )
    );
    outputs.push([snapshot.name, html]);
  }

  if (problems.length > 0) {
    throw new Error(`No snapshot written:\n${problems.join('\n')}`);
  }

  return writeChanged(root, outputs);
};

/**
 * Draws a board in `page` and returns the styles that it writes: the board's own, then the ones that
 * a board function makes when a component calls it in the mount.
 */
export const collectStyles = async (
  page: Pick<Page, 'evaluate'>,
  {
    props,
    state,
  }: { props: Record<string, unknown>; state: Record<string, unknown> }
): Promise<BoardStyle[]> => {
  await page.evaluate(defineTemplateHelpers);
  await page.evaluate(defineTemplateFillers);
  await page.evaluate(defineTemplateWalk);
  await page.evaluate(recordBoardStyles);
  await page.evaluate(fillTemplate, { props, state });

  const own = await page.evaluate(boardStyles);

  await page.evaluate(defineBuilder);
  await page.evaluate(defineClosure);
  await page.evaluate(mountImports);

  return [...own, ...(await page.evaluate(closureStyles))];
};

/* v8 ignore start -- launches Chromium; only runs when invoked directly */
if (import.meta.main) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  const dir = mkdtempSync(join(tmpdir(), 'design-export-'));

  try {
    const changed = await exportSnapshots(
      '.',
      pickNames(readCanvasExport('.'), process.argv.slice(2)),
      {
        render: async (
          html,
          { clip, name, props = {}, state = {}, viewport },
          tokens
        ) => {
          const file = join(dir, `${name}.html`);
          const page = await browser.newPage({ viewport });
          const errors: string[] = [];

          writeFileSync(file, html);
          page.on('pageerror', error => errors.push(error.message));
          await page.route(
            target => target.protocol !== 'file:',
            route => {
              errors.push(`requested ${route.request().url()}`);

              return route.abort();
            }
          );
          await page.goto(pathToFileURL(file).href);

          let snapshot = '';
          let styles: BoardStyle[] = [];

          try {
            styles = await collectStyles(page, { props, state });
            await page.evaluate(defineStyleHelpers);
            await page.evaluate(defineRootHelpers);
            await page.evaluate(inlinePseudoStyles, tokens);
            await page.evaluate(inlineStyles, tokens);
            await page.evaluate(measureTranslates);
            await page.evaluate(defineValueHelpers);

            if (clip) {
              await page.evaluate(clipPage, { clip, viewport });
            }

            await page.evaluate(() => document.fonts.ready);
            snapshot = await page.evaluate(pageHtml);
          } catch (error) {
            // A script error reaches `pageerror`, not `evaluate`; report both, with the name.
            errors.push(String((error as Error).message));
          } finally {
            await page.close();
          }

          if (errors.length > 0) {
            throw new Error(`${name}: ${errors.join('; ')}`);
          }

          return { html: snapshot, styles };
        },
      }
    );

    console.log(
      changed.length > 0
        ? `Rewrote: ${changed.join(', ')}`
        : 'No snapshot changed.'
    );
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  } finally {
    await browser.close();
    rmSync(dir, { force: true, recursive: true });
  }
}
/* v8 ignore stop */
