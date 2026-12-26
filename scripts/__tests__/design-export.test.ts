import type { Page } from '@playwright/test';

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { format } from 'prettier';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BoardStyle } from '@ks/lib/design/types.ts';
import type { CanvasSnapshot } from '@ks/scripts/types.ts';

import { boardSizeProblems } from '@ks/lib/design/sizes.mts';
import {
  makeRoot,
  removeRoot,
  writeUnder,
} from '@ks/scripts/__tests__/temp-root';
import {
  boardStyles,
  clipPage,
  closureStyles,
  collectStyles,
  defineBuilder,
  defineClosure,
  defineRootHelpers,
  defineStyleHelpers,
  defineTemplateFillers,
  defineTemplateHelpers,
  defineTemplateWalk,
  defineValueHelpers,
  exportSnapshots,
  fillTemplate,
  finish,
  inlinePseudoStyles,
  inlineStyles,
  linkMap,
  measureTranslates,
  mountImports,
  pageHtml,
  pickNames,
  prepare,
  readCanvasExport,
  recordBoardStyles,
  snapshotProblems,
  tokenColours,
  usesDesignSystem,
} from '@ks/scripts/design-export.mts';
import { screenNames, snapshotNames } from '@ks/scripts/design-shots.mts';

const DESKTOP = { height: 900, width: 1440 };

const reactNow = () =>
  (
    window as unknown as {
      React: { createElement: (type: string, props: object) => unknown };
    }
  ).React;

// Defines the board component `Card`. It runs `before`, then draws the first function of its
// `list` prop.
const defineCard = (before: () => void = () => undefined) => {
  Object.assign((window as unknown as { KinScape: object }).KinScape, {
    Card: (props: { list: { render: () => unknown }[] }) => {
      before();
      props.list[0].render();

      return document.createElement('section');
    },
  });
};

// A board function prop that draws `<i>` with an off-token size through the mount's React.
const drawsTop = () => reactNow().createElement('i', { style: { top: 3 } });

let root: string;

const put = (path: string, content: string) => {
  writeUnder(root, path, content);
};

beforeEach(() => {
  root = makeRoot('design-export-');
});

afterEach(() => {
  removeRoot(root);
  vi.restoreAllMocks();
});

describe('the real canvas export', () => {
  const canvas = readCanvasExport('.');
  const names = canvas.snapshots.map(snapshot => snapshot.name).toSorted();

  it('names the 143 snapshots of the Screens table and design/source', () => {
    expect(names).toHaveLength(143);
    expect(names).toEqual(snapshotNames('.'));
    expect(names).toEqual(
      screenNames(readFileSync('design/DESIGN.md', 'utf8')).toSorted()
    );
  });

  it('reads boards that exist and links to snapshots that exist', () => {
    const files = [
      ...canvas.snapshots.map(snapshot => snapshot.file),
      ...Object.keys(canvas.links),
    ];

    expect(
      files.filter(file => !existsSync(join('design/canvas/project', file)))
    ).toEqual([]);
    expect(
      Object.values(canvas.links).filter(name => !names.includes(name))
    ).toEqual([]);
  });

  it('matches committed snapshots that pass the checks', () => {
    const tokens = tokenColours(
      readFileSync('design/kinscape.tokens.json', 'utf8')
    );

    expect(
      names.flatMap(name =>
        snapshotProblems(
          readFileSync(`design/source/${name}.html`, 'utf8'),
          tokens
        ).map(problem => `${name}: ${problem}`)
      )
    ).toEqual([]);
  });
});

describe('linkMap', () => {
  it('links each board to its first plain snapshot, and the listed links', () => {
    expect(
      linkMap({
        icon: '',
        links: { 'M.dc.html': 'menu' },
        snapshots: [
          { file: 'A.dc.html', name: 'a', viewport: DESKTOP },
          { file: 'A.dc.html', name: 'a-again', viewport: DESKTOP },
          {
            file: 'B.dc.html',
            name: 'b-props',
            props: { x: 1 },
            viewport: DESKTOP,
          },
          {
            file: 'C.dc.html',
            name: 'c-state',
            state: { x: 1 },
            viewport: DESKTOP,
          },
        ],
      })
    ).toEqual({ 'A.dc.html': 'a.html', 'M.dc.html': 'menu.html' });
  });
});

describe('pickNames', () => {
  const canvas = {
    icon: '',
    links: {},
    snapshots: [
      { file: 'A.dc.html', name: 'a', viewport: DESKTOP },
      { file: 'A.dc.html', name: 'a-again', viewport: DESKTOP },
      { file: 'B.dc.html', name: 'b', viewport: DESKTOP },
      { file: 'C.dc.html', name: 'c', viewport: DESKTOP },
    ],
  };

  it('gives no name for no argument, so the export is whole', () => {
    expect(pickNames(canvas, [])).toEqual([]);
  });

  it('gives each snapshot of two boards, and only those', () => {
    expect(
      pickNames(canvas, ['--board', 'A.dc.html', '--board', 'C.dc.html'])
    ).toEqual(['a', 'a-again', 'c']);
  });

  it('keeps a plain name beside a board', () => {
    expect(pickNames(canvas, ['b', '--board', 'C.dc.html'])).toEqual([
      'b',
      'c',
    ]);
  });

  it('throws for a --board with no file, not a full export', () => {
    expect(() => pickNames(canvas, ['b', '--board'])).toThrow(
      '--board needs a board file'
    );
  });

  it('throws for a board with no snapshot', () => {
    expect(() => pickNames(canvas, ['--board', 'Z.dc.html'])).toThrow(
      'No snapshot of board: Z.dc.html'
    );
  });
});

describe('prepare and finish', () => {
  const urls = {
    fonts: 'file:///r/$&fonts.css',
    helpers: 'file:///r/$&board-helpers.js',
    icon: 'file:///r/icon0.svg',
  };

  it('prepare drops web fonts and support.js, and loads local fonts and the icon', () => {
    expect(
      prepare(
        '<head>\n<title>T</title>\n<script src="./support.js"></script>\n</head><body><link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.gstatic.com/x" rel="stylesheet"><img src="/_blob/i"><img src="/_blob/i"></body>',
        '/_blob/i',
        urls
      )
    ).toBe(
      '<head>\n<title>T</title>\n<link rel="stylesheet" href="file:///r/$&fonts.css">\n</head><body><img src="file:///r/icon0.svg"><img src="file:///r/icon0.svg"></body>'
    );
  });

  it('prepare loads the board helpers from the repo file', () => {
    expect(
      prepare(
        '<head><script src="./board-helpers.js"></script></head>',
        '/_blob/i',
        urls
      )
    ).toBe(`<head><script src="${urls.helpers}"></script></head>`);
  });

  it('a board uses the design system if it mounts a component or links its tokens', () => {
    expect(
      usesDesignSystem(
        '<x-import component-from-global-scope="K.B"></x-import>'
      )
    ).toBe(true);
    expect(
      usesDesignSystem('<link rel="stylesheet" href="ds/kinscape/tokens.css">')
    ).toBe(true);
    expect(usesDesignSystem('<div style="gap: 4px"></div>')).toBe(false);
  });

  it('prepare loads a design system from files: React 18, its CSS as a style and its scripts', () => {
    const system = {
      css: '.a { color: $& }',
      design: 'file:///d/$&/',
      react: 'file:///r/react.js',
      reactDom: 'file:///r/react-dom.js',
    };

    expect(
      prepare(
        [
          '<script src="./support.js"></script>',
          '<link rel="stylesheet" href="ds/kinscape/tokens.css">',
          '<link rel="stylesheet" href="ds/kinscape/components/bundle.css">',
          '<script src="ds/kinscape/components/bundle.js"></script>',
        ].join(''),
        '/_blob/i',
        { ...urls, system }
      )
    ).toBe(
      [
        `<link rel="stylesheet" href="${urls.fonts}">`,
        '<link rel="stylesheet" href="file:///d/$&/tokens.css">',
        '<style data-bundle>.a { color: $& }</style>',
        '<script src="file:///r/react.js"></script>',
        '<script src="file:///r/react-dom.js"></script>',
        '<script src="file:///d/$&/components/bundle.js"></script>',
      ].join('')
    );
  });

  it('finish points the icon at the app and board links at snapshots', () => {
    expect(
      finish(
        '<img src="file:///r/icon0.svg"><a href="A.dc.html"></a><a href="B.dc.html"></a><a href="C.dc.html?x"></a>',
        urls.icon,
        { 'A.dc.html': 'a.html' }
      )
    ).toBe(
      '<img src="../../app/icon0.svg"><a href="a.html"></a><a href="B.dc.html"></a><a href="C.dc.html?x"></a>'
    );
  });
});

describe('tokenColours and snapshotProblems', () => {
  const tokens = tokenColours(
    '{ "a": "#264f29", "b": "#FFF", "c": "rgb(24 33 27 / 0.45)" }'
  );

  it('reads hex and rgb token colours', () => {
    expect(tokens).toEqual(new Set(['24,33,27', '255,255,255', '38,79,41']));
  });

  it('passes token colours in any form', () => {
    expect(
      snapshotProblems(
        '<p style="color: #264F29; background: rgba(24, 33, 27, 0.5); border-color: #ffffff">',
        tokens
      )
    ).toEqual([]);
  });

  it('names each colour that is not a token, once', () => {
    expect(
      snapshotProblems(
        '<p style="color: #123456; fill: #123456; stroke: rgb(1, 2, 3)">',
        tokens
      )
    ).toEqual([
      '#123456 is not in design/kinscape.tokens.json',
      'rgb(1, 2, 3) is not in design/kinscape.tokens.json',
    ]);
  });

  it('checks 4- and 8-digit hex on their colour digits, ignoring alpha', () => {
    expect(
      snapshotProblems(
        '<i fill="#264f2980"></i><i fill="#fffa"></i><i fill="#12345678"></i><i fill="#1234"></i>',
        tokens
      )
    ).toEqual([
      '#12345678 is not in design/kinscape.tokens.json',
      '#1234 is not in design/kinscape.tokens.json',
    ]);
  });

  it('reports rgb() colours it cannot read as integers', () => {
    expect(
      snapshotProblems(
        '<i style="color: rgb(100% 0% 0%); fill: rgba(255.5, 0, 0, 1); stroke: rgb(24 33 27)">',
        tokens
      )
    ).toEqual([
      'rgb(100% 0% 0%) cannot be read as a colour',
      'rgba(255.5, 0, 0, 1) cannot be read as a colour',
    ]);
  });

  it('names colour keywords in any declaration, whatever the property', () => {
    expect(
      snapshotProblems(
        '<i style="accent-color: green; text-decoration: underline red; background-image: linear-gradient(white, #264F29); column-rule: 1px solid gold; scrollbar-color: navy tan; -webkit-text-fill-color: pink"></i><style>b{border-image: linear-gradient(plum, plum) 1}</style><b stop-color="Ivory" flood-color="snow" lighting-color="peru"></b>',
        tokens
      )
    ).toEqual([
      'green is not in design/kinscape.tokens.json',
      'red is not in design/kinscape.tokens.json',
      'white is not in design/kinscape.tokens.json',
      'gold is not in design/kinscape.tokens.json',
      'navy is not in design/kinscape.tokens.json',
      'tan is not in design/kinscape.tokens.json',
      'pink is not in design/kinscape.tokens.json',
      'plum is not in design/kinscape.tokens.json',
      'Ivory is not in design/kinscape.tokens.json',
      'snow is not in design/kinscape.tokens.json',
      'peru is not in design/kinscape.tokens.json',
    ]);
  });

  it('names the SVG color and HTML bgcolor attributes', () => {
    expect(
      snapshotProblems(
        '<svg color="red"><path fill="currentColor"></path></svg><table bgcolor="Teal"></table>',
        tokens
      )
    ).toEqual([
      'red is not in design/kinscape.tokens.json',
      'Teal is not in design/kinscape.tokens.json',
    ]);
  });

  it('names CSS system colours', () => {
    expect(
      snapshotProblems(
        '<i style="color: CanvasText; background: Canvas; border-color: LinkText"></i><b fill="Highlight"></b>',
        tokens
      )
    ).toEqual([
      'CanvasText is not in design/kinscape.tokens.json',
      'Canvas is not in design/kinscape.tokens.json',
      'LinkText is not in design/kinscape.tokens.json',
      'Highlight is not in design/kinscape.tokens.json',
    ]);
  });

  it('does not read page text as CSS', () => {
    expect(
      snapshotProblems('<p>Primary: brand, white text. Note: red</p>', tokens)
    ).toEqual([]);
  });

  it('does not read text and reference attributes', () => {
    expect(
      snapshotProblems(
        '<nav aria-label="Orange menu" role="menu" id="red" data-note="white text"><input type="text" title="White" value="Orange Free State"></nav>',
        tokens
      )
    ).toEqual([]);
  });

  it('names colour keywords in style declarations and fill/stroke, not none or currentColor', () => {
    expect(
      snapshotProblems(
        '<i style="color: red; border: 1px solid White; background: url(a.svg)"><b fill="none" stroke="currentColor"></b><b fill="Teal"></b><b style="background: transparent; border-bottom: 1px solid #264F29"></b></i>',
        tokens
      )
    ).toEqual([
      'red is not in design/kinscape.tokens.json',
      'White is not in design/kinscape.tokens.json',
      'uses url(), which the colour check cannot read',
      'Teal is not in design/kinscape.tokens.json',
    ]);
  });

  it('names any function it cannot read, in CSS or an attribute, but passes url(#id)', () => {
    expect(
      snapshotProblems(
        '<i style="color: hsl(0 0% 0%); fill: url(#a); background: light-dark(#fff, #fff)"></i><b fill="url(#b) none" stroke="color-mix(in srgb, #fff, #264f29)"></b><style>b{color: oklch(0.5 0.1 20)}</style>',
        tokens
      )
    ).toEqual([
      'stroke="color-mix(in srgb, #fff, #264f29)" cannot be read as a colour',
      'uses hsl(), which the colour check cannot read',
      'uses light-dark(), which the colour check cannot read',
      'uses color-mix(), which the colour check cannot read',
      'uses oklch(), which the colour check cannot read',
    ]);
  });

  it('names a function after leading digits, and skips parentheses with no name', () => {
    expect(
      snapshotProblems(
        '<i style="margin: rotate(1px) 2(3); width: 1x(4); height: 9abc(1)"></i>',
        tokens
      )
    ).toEqual([
      'uses x(), which the colour check cannot read',
      'uses abc(), which the colour check cannot read',
    ]);
  });

  it('reports a colour attribute whose value it cannot read, as legacy HTML makes a colour of any text', () => {
    expect(
      snapshotProblems(
        '<body text="chucknorris" link="ff0000"><table bordercolor="#12345"></table><i fill="#264f29" vlink="Navy"></i></body>',
        tokens
      )
    ).toEqual([
      'text="chucknorris" cannot be read as a colour',
      'link="ff0000" cannot be read as a colour',
      'bordercolor="#12345" cannot be read as a colour',
      'Navy is not in design/kinscape.tokens.json',
    ]);
  });

  it('names colour keywords in any attribute, Background, Menu and -webkit- colours', () => {
    expect(
      snapshotProblems(
        '<animate to="red" values="#264f29;blue"></animate><i style="color: Background; border-color: -webkit-link"></i><b fill="Menu"></b>',
        tokens
      )
    ).toEqual([
      'red is not in design/kinscape.tokens.json',
      'blue is not in design/kinscape.tokens.json',
      'Background is not in design/kinscape.tokens.json',
      '-webkit-link is not in design/kinscape.tokens.json',
      'Menu is not in design/kinscape.tokens.json',
    ]);
  });

  it('reads legacy HTML colour attributes as legacy HTML does', () => {
    expect(
      snapshotProblems(
        '<body bgcolor="#264F29" text="transparent"><td bgcolor="none"></td><td bgcolor="rgb(38, 79, 41)"></td><font color="#264f2980"></font><path fill="inherit"></path></body>',
        tokens
      )
    ).toEqual([
      'bgcolor="none" cannot be read as a colour',
      'bgcolor="rgb(38, 79, 41)" cannot be read as a colour',
      'color="#264f2980" cannot be read as a colour',
    ]);
  });

  it('reads style-block declarations, not selectors, and rejects @import', () => {
    expect(
      snapshotProblems(
        '<style>@import "a.css"; li:nth-child(2) mark{color: #264f29}@media (min-width: 1px){a:hover{color: red; transform: translate3d(0, 0, 0)}}</style>',
        tokens
      )
    ).toEqual([
      'contains @import',
      'red is not in design/kinscape.tokens.json',
      'uses translate3d(), which the colour check cannot read',
    ]);
  });

  it('reads single-quoted attributes, as Prettier writes them', () => {
    expect(
      snapshotProblems(
        `<i style='font-family: "A"; color: red'></i><i fill='teal'></i><i bgcolor='none'></i><i title='red'></i>`,
        tokens
      )
    ).toEqual([
      "bgcolor='none' cannot be read as a colour",
      'red is not in design/kinscape.tokens.json',
      'teal is not in design/kinscape.tokens.json',
    ]);
  });

  it('reads declarations beside a nested rule', () => {
    expect(
      snapshotProblems(
        '<style>.a{color: red; &:hover{color: #264f29} background: oklch(1 0 0)}</style>',
        tokens
      )
    ).toEqual([
      'red is not in design/kinscape.tokens.json',
      'uses oklch(), which the colour check cannot read',
    ]);
  });

  it('reports a CSS escape, which can spell a colour', () => {
    expect(snapshotProblems('<i style="color: r\\65 d"></i>', tokens)).toEqual([
      'r\\65 d uses a CSS escape, which the colour check cannot read',
    ]);
  });

  it.each([
    ['var(', '<i style="color: var(--x)">'],
    ['calc(', '<i style="width: calc(1px + 2px)">'],
    ['<script', '<script>x</script>'],
    ['x-import', '<x-import></x-import>'],
    ['{{', '<i>{{ x }}</i>'],
    ['_blob', '<img src="/_blob/i">'],
    ['http://', '<a href="http://x.test">'],
    ['https://', '<a href="https://x.test">'],
    ['.dc.html', '<a href="A.dc.html">'],
  ])('rejects %s', (label, html) => {
    expect(snapshotProblems(html, tokens)).toEqual([`contains ${label}`]);
  });
});

describe('fillTemplate', () => {
  beforeEach(() => {
    defineTemplateHelpers();
    defineTemplateFillers();
    defineTemplateWalk();
  });

  const COMPONENT = `class Component extends DCLogic {
  constructor(props) { super(props); this.state = { kept: 'k', no: true }; }
  renderVals() { return { ...this.props, ...this.state }; }
}`;

  const putBoard = (body: string, script = COMPONENT, props?: string) => {
    const data = props === undefined ? '' : ` data-props='${props}'`;

    document.head.innerHTML = '<title>T</title>';
    document.body.innerHTML = `<x-dc>${body}</x-dc><script type="text/x-dc" data-dc-script${data}>${script}</script>`;
  };

  const filled = () => document.querySelector('x-dc')?.innerHTML;

  it('fills text, attributes, loops and conditions from renderVals', () => {
    putBoard(
      [
        '<helmet><style>p{}</style></helmet>',
        '<p title="{{ title }}" class="a {{ kept }}">Hi {{ who.name }}{{ missing.deep }}!</p><p>plain</p><!-- note -->',
        '<sc-for list="{{ items }}" as="row"><i>{{ $index }}:{{ row }}</i></sc-for>',
        '<sc-for list="{{ items }}"><b>{{ item }}</b></sc-for>',
        '<sc-for list="{{ none }}"><u>x</u></sc-for>',
        '<sc-if value="{{ yes }}"><em>{{ title }}</em></sc-if>',
        '<sc-if value="{{ false }}"><s>gone</s></sc-if>',
        '<input checked="{{ true }}" disabled="{{ no }}" onclick="{{ go }}" onchange="keep()">',
      ].join(''),
      COMPONENT,
      '{"title":{"default":"Ti"},"who":{"default":{"name":"Ann"}},"items":{"default":["z"]},"$preview":{"default":1},"flag":{"editor":"boolean"}}'
    );

    fillTemplate({
      props: { items: ['a', 'b'], yes: true },
      state: { no: false },
    });

    expect(document.head.innerHTML).toBe('<title>T</title><style>p{}</style>');
    expect(filled()).toBe(
      [
        '<p title="Ti" class="a k">Hi Ann!</p><p>plain</p><!-- note -->',
        '<i>0:a</i><i>1:b</i>',
        '<b>a</b><b>b</b>',
        '<em>Ti</em>',
        '<input checked="" onchange="keep()">',
      ].join('')
    );
  });

  it("keeps each <x-import>'s props as values, with kebab-case names in camelCase", () => {
    putBoard(
      [
        '<x-import component-from-global-scope="K.B" variant="primary" default-value="v" aria-label="Go" data-id="a {{ who }}" on-toggle="{{ go }}" options="{{ opts }}" day="{{ n }}" full="{{ yes }}" style="flex: 1">Save {{ who }}</x-import>',
        '<x-import component-from-global-scope="K.G"><x-import component-from-global-scope="K.I" n="{{ n }}"></x-import></x-import>',
      ].join('')
    );

    const go = () => {};

    fillTemplate({
      props: { go, n: 5, opts: [{ a: 1 }], who: 'Ann', yes: true },
      state: {},
    });

    const [first, group, item] = Array.from(
      document.querySelectorAll('x-import')
    ) as unknown as {
      getAttribute: (name: string) => string;
      props: object;
      textContent: string;
    }[];

    expect(first.props).toEqual({
      'aria-label': 'Go',
      'data-id': 'a Ann',
      day: 5,
      defaultValue: 'v',
      full: true,
      onToggle: go,
      options: [{ a: 1 }],
      variant: 'primary',
    });
    expect(first.getAttribute('options')).toBe('{{ opts }}');
    expect(first.textContent).toBe('Save Ann');
    expect(group.props).toEqual({});
    expect(item.props).toEqual({ n: 5 });
  });

  it('works without prop definitions or a helmet', () => {
    putBoard(
      '<p>{{ a }}</p>',
      'class Component extends DCLogic { renderVals() { return this.props; } }'
    );

    fillTemplate({ props: { a: 1 }, state: {} });

    expect(document.head.innerHTML).toBe('<title>T</title>');
    expect(filled()).toBe('<p>1</p>');
  });

  it('rejects a page that is not a board', () => {
    document.body.innerHTML = '<p>x</p>';

    expect(() => fillTemplate({ props: {}, state: {} })).toThrow(
      'Not a canvas board'
    );
  });

  it('rejects a script with no Component', () => {
    putBoard('<p>x</p>', 'class Other {}');

    expect(() => fillTemplate({ props: {}, state: {} })).toThrow(
      'The board script defines no Component'
    );
  });

  it.each([
    ['<sc-if value="yes"><p>x</p></sc-if>', '<sc-if value>'],
    ['<sc-for><p>x</p></sc-for>', '<sc-for list>'],
  ])('rejects %s without one binding', (body, label) => {
    putBoard(body);

    expect(() => fillTemplate({ props: {}, state: {} })).toThrow(
      `${label} needs one {{…}} binding`
    );
  });
});

describe('mountImports', () => {
  type Tree = {
    children: unknown[];
    component: (props: Record<string, unknown>) => Node;
    props: Record<string, unknown>;
  };

  const draw = (tree: unknown): Node =>
    typeof tree === 'string'
      ? document.createTextNode(tree)
      : (tree as Tree).component({
          ...(tree as Tree).props,
          children: (tree as Tree).children.map(draw),
        });

  const box = (tag: string, props: Record<string, unknown>) => {
    const element = document.createElement(tag);

    if (typeof props.variant === 'string') {
      element.dataset.variant = props.variant;
    }

    element.append(...(props.children as Node[]));

    return element;
  };

  const board = (body: string) => {
    document.head.innerHTML = '<title>T</title>';
    document.body.innerHTML = `<x-dc>${body}</x-dc><script type="text/x-dc" data-dc-script>class Component extends DCLogic { renderVals() { return {}; } }</script>`;
    defineTemplateHelpers();
    defineTemplateFillers();
    defineTemplateWalk();
    fillTemplate({ props: {}, state: {} });
    defineBuilder();
  };

  const install = () =>
    Object.assign(window, {
      KinScape: {
        Button: (props: Record<string, unknown>) => box('button', props),
        Group: Object.assign(
          (props: Record<string, unknown>) => box('ul', props),
          { Item: (props: Record<string, unknown>) => box('li', props) }
        ),
      },
      React: {
        createElement: (
          component: unknown,
          props: unknown,
          ...children: unknown[]
        ) => ({ children, component, props }),
      },
      ReactDOM: {
        createRoot: (container: Element) => ({
          render: (tree: unknown) => container.replaceChildren(draw(tree)),
        }),
        flushSync: (run: () => void) => run(),
      },
    });

  afterEach(() => {
    for (const name of ['KinScape', 'React', 'ReactDOM']) {
      delete (window as unknown as Record<string, unknown>)[name];
    }
  });

  it('renders each top-level <x-import> with its props and children, nested ones too', async () => {
    install();
    board(
      [
        '<x-import component-from-global-scope="KinScape.Button" variant="primary">Save pin</x-import>',
        '<x-import component-from-global-scope="KinScape.Group">\n  <x-import component-from-global-scope="KinScape.Group.Item">One</x-import>\n</x-import>',
      ].join('')
    );

    await mountImports();

    expect(document.querySelector('button')?.outerHTML).toBe(
      '<button data-variant="primary">Save pin</button>'
    );
    expect(document.querySelector('ul')?.outerHTML).toBe(
      '<ul><li>One</li></ul>'
    );
    expect(document.querySelectorAll('li')).toHaveLength(1);
  });

  it("records the style that a board's function prop draws in the mount, not the component's own", async () => {
    install();
    defineCard(() => reactNow().createElement('div', { style: { gap: 9 } }));
    board('<x-import component-from-global-scope="KinScape.Card"></x-import>');
    recordBoardStyles();
    boardStyles();
    defineClosure();

    const element = { $$typeof: Symbol.for('react.memo') };
    const when = new Date(0);

    Object.assign(document.querySelector('x-import')!, {
      props: {
        element,
        empty: null,
        list: [{ render: drawsTop }],
        when,
      },
    });

    await mountImports();

    expect(closureStyles()).toEqual([
      { own: undefined, style: { top: 3 }, tag: 'i' },
    ]);
    expect(
      (document.querySelector('x-import') as unknown as { props: object }).props
    ).toMatchObject({ element, empty: null, when });
    expect(
      (
        document.querySelector('x-import') as unknown as {
          props: { element: object; when: Date };
        }
      ).props.element
    ).toBe(element);
    delete (window as unknown as Record<string, unknown>).kinscapeRecorded;
    delete (window as unknown as Record<string, unknown>).kinscapeClose;
  });

  // NFR-05, NFR-06
  it("collects a board function's off-token size from the mount, and the board check names it", async () => {
    install();
    defineCard();
    document.head.innerHTML = '<title>T</title>';
    document.body.innerHTML =
      '<x-dc><x-import component-from-global-scope="KinScape.Card" list="{{ list }}"></x-import></x-dc><script type="text/x-dc" data-dc-script>class Component extends DCLogic { renderVals() { return this.props; } }</script>';

    const page = {
      evaluate: async (run: (arg?: unknown) => unknown, arg?: unknown) =>
        run(arg),
    } as unknown as Pick<Page, 'evaluate'>;
    const styles = await collectStyles(page, {
      props: {
        list: [{ render: drawsTop }],
      },
      state: {},
    });

    expect(styles).toEqual([{ own: undefined, style: { top: 3 }, tag: 'i' }]);
    expect(boardSizeProblems('A.dc.html', styles).join('\n')).toContain(
      'top 3px'
    );
    delete (window as unknown as Record<string, unknown>).kinscapeRecorded;
    delete (window as unknown as Record<string, unknown>).kinscapeClose;
  });

  it('does nothing on a board with no <x-import>, needing no React', async () => {
    board('<p>x</p>');

    await expect(mountImports()).resolves.toBeUndefined();
  });

  it('rejects when React 18 is not loaded', async () => {
    board(
      '<x-import component-from-global-scope="KinScape.Button"></x-import>'
    );

    await expect(mountImports()).rejects.toThrow('React 18 is not loaded');
  });

  it.each([
    [
      'a component the page does not define',
      '<x-import component-from-global-scope="Nope.Deep"></x-import>',
      'No component Nope.Deep',
    ],
    [
      'a comment inside an <x-import>',
      '<x-import component-from-global-scope="KinScape.Button"><!-- c --></x-import>',
      'Unsupported <#comment> inside <x-import>',
    ],
    [
      'an <svg> inside an <x-import>',
      '<x-import component-from-global-scope="KinScape.Button"><svg></svg></x-import>',
      'Unsupported <svg> inside <x-import>',
    ],
  ])('rejects %s', async (_, markup, message) => {
    install();
    board(markup);

    await expect(mountImports()).rejects.toThrow(message);
  });

  it('renders HTML markup inside an <x-import>, with class, for and style as React props', async () => {
    const React = await import('react');
    const ReactDOM = await import('react-dom');
    const { createRoot } = await import('react-dom/client');
    const item = ({ children }: { children?: React.ReactNode }) =>
      React.createElement('li', null, children);

    Object.assign(window, {
      KinScape: {
        Group: Object.assign(
          ({ children }: { children?: React.ReactNode }) =>
            React.createElement('ul', null, children),
          { Item: item }
        ),
      },
      React,
      ReactDOM: { createRoot, flushSync: ReactDOM.flushSync },
    });
    board(
      '<x-import component-from-global-scope="KinScape.Group"><div class="row" aria-label="Row" style="margin: var(--a) 4px; --x: 1"><label for="a">A</label><br><x-import component-from-global-scope="KinScape.Group.Item">One</x-import></div></x-import>'
    );

    await mountImports();

    expect(document.querySelector('ul')?.innerHTML).toBe(
      '<div class="row" aria-label="Row" style="margin: var(--a) 4px; --x: 1"><label for="a">A</label><br><li>One</li></div>'
    );
  });

  it('keeps a single space between inline elements and drops other whitespace', async () => {
    const React = await import('react');
    const ReactDOM = await import('react-dom');
    const { createRoot } = await import('react-dom/client');

    Object.assign(window, {
      KinScape: {
        Group: ({ children }: { children?: React.ReactNode }) =>
          React.createElement('ul', null, children),
      },
      React,
      ReactDOM: { createRoot, flushSync: ReactDOM.flushSync },
    });
    board(
      '<x-import component-from-global-scope="KinScape.Group"> <p><span>Born</span> <strong>1820</strong>\n<em>x</em></p> </x-import>'
    );

    await mountImports();

    expect(document.querySelector('ul')?.innerHTML).toBe(
      '<p><span>Born</span> <strong>1820</strong><em>x</em></p>'
    );
  });
});

describe('inlinePseudoStyles and inlineStyles', () => {
  beforeEach(() => {
    defineStyleHelpers();
    defineRootHelpers();
  });

  it('writes the computed values of the declared properties onto every element a rule matches, then drops the stylesheet', () => {
    document.head.innerHTML =
      '<title>T</title><style data-bundle>@font-face{font-family:f}:root{--x:1px}.a{width:1px;margin-top:0;transition-property:width;border-top-color:red}@media (min-width:1px){.a{padding-top:1px}}.b:hover{height:1px}.c{--y:2px}</style>';
    document.body.innerHTML =
      '<p class="a">out</p><x-import><i class="a"><u class="b"></u></i><s class="c"></s></x-import>';
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (name: string) =>
        name === 'border-top-color' ? 'rgba(0, 0, 0, 0)' : '5px',
    } as unknown as CSSStyleDeclaration);

    inlineStyles([]);

    expect(document.body.innerHTML).toBe(
      '<p class="a" style="width: 5px; margin-top: 5px; border-top-color: transparent; padding-top: 5px;">out</p><x-import><i class="a" style="width: 5px; margin-top: 5px; border-top-color: transparent; padding-top: 5px;"><u class="b"></u></i><s class="c"></s></x-import>'
    );
    expect(document.querySelector('style')).toBeNull();
  });

  it('reads every value before it writes one, so a write does not change what a later element reads', () => {
    document.head.innerHTML =
      '<title>T</title><style data-bundle>.a{height:1px}</style>';
    document.body.innerHTML =
      '<x-import><i class="a"></i><b class="a"></b></x-import>';

    // A write to the first element grows what the second reads, as a flex basis does.
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      () =>
        ({
          getPropertyValue: () =>
            `${10 + document.querySelectorAll('[style]').length * 5}px`,
        }) as unknown as CSSStyleDeclaration
    );

    inlineStyles([]);

    expect(
      Array.from(document.querySelectorAll('.a'), node =>
        node.getAttribute('style')
      )
    ).toEqual(['height: 10px;', 'height: 10px;']);
  });

  it('keeps a bundle :root name that :root lacks in <style data-root>', () => {
    document.head.innerHTML =
      '<title>T</title><style data-bundle>:root{--type-body-size:0.9375rem;--space-gap-m:1rem}.a{width:1px}</style>';
    document.body.innerHTML = '<x-import><i class="a"></i></x-import>';
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (name: string) => {
        if (name === '--space-gap-m') return ' 1rem ';

        return name === 'width' ? '5px' : '';
      },
    } as unknown as CSSStyleDeclaration);

    inlineStyles([]);

    expect(document.querySelector('style[data-bundle]')).toBeNull();
    expect(document.querySelector('style[data-root]')?.textContent).toBe(
      ':root{--type-body-size:0.9375rem;}'
    );
  });

  it('adds no <style data-root> when :root has every name', () => {
    document.head.innerHTML =
      '<title>T</title><style data-bundle>:root{--x:1px}.a{width:1px}</style>';
    document.body.innerHTML = '<x-import><i class="a"></i></x-import>';
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: () => '1px',
    } as unknown as CSSStyleDeclaration);

    inlineStyles([]);

    expect(document.querySelector('style[data-root]')).toBeNull();
  });

  // A pseudo-element has no `style` attribute, so its rules stay as CSS with written-out values.
  describe('a pseudo-element rule', () => {
    const inline = (tokens: string[]) => {
      inlinePseudoStyles(tokens);
      inlineStyles(tokens);
    };
    const computed = (values: (name: string) => string) =>
      ({ getPropertyValue: values }) as unknown as CSSStyleDeclaration;

    it('keeps the computed values in a <style> block, under a selector that names the element', () => {
      document.head.innerHTML =
        "<title>T</title><style data-bundle>.a::before{content:'';width:1px;transition-property:width}.a,:is(.b,.c)::after{color:red}.a:hover::before{height:1px}.z::before{width:1px}</style>";
      document.body.innerHTML =
        '<x-import><i class="a"></i><u class="b"></u></x-import>';
      vi.spyOn(window, 'getComputedStyle').mockImplementation(
        (_element, pseudo) =>
          computed(name => {
            // The stylesheet still applies while a pseudo-element is read.
            if (document.querySelector('style[data-bundle]') === null)
              return '';
            if (pseudo === '::before') {
              return { content: '""', width: '44px' }[name] ?? '';
            }

            return pseudo === '::after' ? 'rgb(1, 2, 3)' : 'rgb(4, 5, 6)';
          })
      );

      inline([]);

      expect(document.body.innerHTML).toBe(
        '<x-import><i class="a" data-pseudo="1" style="color: rgb(4, 5, 6);"></i><u class="b" data-pseudo="2"></u></x-import>'
      );
      expect(document.querySelector('style[data-bundle]')).toBeNull();
      expect(document.querySelector('style[data-pseudo]')?.textContent).toBe(
        '[data-pseudo="1"]::before{content: ""; width: 44px;}\n[data-pseudo="2"]::after{color: rgb(1, 2, 3);}'
      );
    });

    it('does nothing without the stylesheet', () => {
      document.head.innerHTML = '<title>T</title>';
      document.body.innerHTML = '<i></i>';

      inlinePseudoStyles([]);

      expect(document.documentElement.innerHTML).toBe(
        '<head><title>T</title></head><body><i></i></body>'
      );
    });

    it('adds no <style> block when no pseudo-element rule matches', () => {
      document.head.innerHTML =
        '<title>T</title><style data-bundle>.z::before{width:1px}</style>';
      document.body.innerHTML = '<x-import><i class="a"></i></x-import>';

      inline([]);

      expect(document.querySelector('style')).toBeNull();
      expect(document.body.innerHTML).toBe(
        '<x-import><i class="a"></i></x-import>'
      );
    });

    // Chromium gives the element's own style for `::-webkit-slider-thumb`, so the values come
    // from a probe that takes the rules' declarations.
    it('reads a ::-webkit- rule from a probe beside the element, in rule order', () => {
      document.head.innerHTML =
        '<title>T</title><style data-bundle>.s input::-webkit-slider-thumb{height:1px;width:2px}.s input::-webkit-slider-thumb{height:3px}</style>';
      document.body.innerHTML =
        '<x-import><b class="s"><input type="range"></b></x-import>';

      const probed: string[] = [];

      vi.spyOn(window, 'getComputedStyle').mockImplementation(
        (element, pseudo) => {
          const probe = element as HTMLElement;

          if (pseudo === undefined && probe.tagName === 'I') {
            probed.push(
              `${probe.parentElement?.previousElementSibling?.tagName} ${probe.parentElement?.getAttribute('style')} ${probe.style.height} ${probe.style.width}`
            );
          }

          return computed(name =>
            pseudo === undefined && probe.tagName === 'I'
              ? probe.style.getPropertyValue(name).replace('px', '0px')
              : 'own'
          );
        }
      );

      inline([]);

      expect(probed[0]).toBe('INPUT display: none; 3px 2px');
      expect(document.body.innerHTML).toBe(
        '<x-import><b class="s"><input type="range" data-pseudo="1"></b></x-import>'
      );
      expect(document.querySelector('style[data-pseudo]')?.textContent).toBe(
        '[data-pseudo="1"]::-webkit-slider-thumb{height: 30px; width: 20px;}'
      );
    });

    it('leaves out a pseudo-element that needs a url() value', () => {
      document.head.innerHTML =
        '<title>T</title><style data-bundle>.a::before{width:1px}.a::after{width:1px;mask-image:none}</style>';
      document.body.innerHTML = '<x-import><i class="a"></i></x-import>';
      vi.spyOn(window, 'getComputedStyle').mockImplementation(
        (_element, pseudo) =>
          computed(name =>
            pseudo === '::after' && name === 'mask-image'
              ? 'url("data:image/svg+xml,x")'
              : '5px'
          )
      );

      inline([]);

      expect(document.querySelector('style[data-pseudo]')?.textContent).toBe(
        '[data-pseudo="1"]::before{width: 5px;}'
      );
    });

    it("drops the browser's colour of a zero-width border", () => {
      document.head.innerHTML =
        '<title>T</title><style data-bundle>::before{border-top-width:0;border-top-color:red}</style>';
      document.body.innerHTML = '<i></i>';
      vi.spyOn(window, 'getComputedStyle').mockReturnValue(
        computed(name =>
          name === 'border-top-color' ? 'rgb(128, 128, 128)' : '0px'
        )
      );

      inline([]);

      expect(document.querySelector('style[data-pseudo]')?.textContent).toBe(
        '[data-pseudo="1"]::before{border-top-width: 0px;}'
      );
    });
  });

  it('does nothing without the stylesheet on a page with no <x-import>', () => {
    document.head.innerHTML = '<title>T</title>';
    document.body.innerHTML = '<i></i>';

    inlineStyles([]);

    expect(document.body.innerHTML).toBe('<i></i>');
  });

  it('throws on <x-import> without the stylesheet', () => {
    document.head.innerHTML = '<title>T</title>';
    document.body.innerHTML = '<x-import><i></i></x-import>';

    expect(() => inlineStyles([])).toThrow('<x-import> but no bundle <style>');
  });

  describe('a zero-width border', () => {
    const run = (tokens: string[]) => {
      document.head.innerHTML =
        '<title>T</title><style data-bundle>.a{border-top-width:0;border-top-color:red}</style>';
      document.body.innerHTML = '<x-import><i class="a"></i></x-import>';
      vi.spyOn(window, 'getComputedStyle').mockReturnValue({
        getPropertyValue: (name: string) =>
          name === 'border-top-color' ? 'rgb(128, 128, 128)' : '0px',
      } as unknown as CSSStyleDeclaration);

      inlineStyles(tokens);

      return document.querySelector('i')?.getAttribute('style');
    };

    it("drops the browser's colour", () => {
      expect(run([])).toBe('border-top-width: 0px;');
    });

    it('keeps a token colour', () => {
      expect(run(['128,128,128'])).toBe(
        'border-top-width: 0px; border-top-color: rgb(128, 128, 128);'
      );
    });
  });

  // A radio with `outline: none` computes its outline colour from the default text colour, black,
  // and Chromium leaves its outline width at 3px: only `outline-style` says it is not drawn.
  describe('an outline that is not drawn', () => {
    const run = (tokens: string[], style: string) => {
      document.head.innerHTML =
        '<title>T</title><style data-bundle>.a{outline-style:none;outline-color:red}</style>';
      document.body.innerHTML = '<x-import><input class="a"></x-import>';
      vi.spyOn(window, 'getComputedStyle').mockReturnValue({
        getPropertyValue: (name: string) =>
          name === 'outline-color' ? 'rgb(0, 0, 0)' : style,
      } as unknown as CSSStyleDeclaration);

      inlineStyles(tokens);

      return document.querySelector('input')?.getAttribute('style');
    };

    it("drops the browser's colour", () => {
      expect(run([], 'none')).toBe('outline-style: none;');
    });

    it('keeps a token colour', () => {
      expect(run(['0,0,0'], 'none')).toBe(
        'outline-style: none; outline-color: rgb(0, 0, 0);'
      );
    });

    it('keeps the colour of an outline that is drawn', () => {
      expect(run([], 'solid')).toBe(
        'outline-style: solid; outline-color: rgb(0, 0, 0);'
      );
    });
  });

  it('leaves only token colours on Divider and MenuPanel', async () => {
    const { act, createElement, Fragment } = await import('react');
    const { createRoot } = await import('react-dom/client');
    const { Divider } = await import('@ks/app/components/foundation/Divider');
    const { MenuPanel } = await import('@ks/app/components/overlays/Menu');
    const css = ['foundation/Divider', 'overlays/Menu']
      .map(file =>
        readFileSync(`app/components/${file}.module.css`, 'utf8').replace(
          /^[ \t]*composes:.*$/gm,
          ''
        )
      )
      .join('\n');
    const container = document.createElement('div');

    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    document.head.innerHTML = `<title>T</title><style data-bundle>${css}</style>`;
    document.body.replaceChildren(container);
    await act(async () => {
      createRoot(container).render(
        createElement(
          Fragment,
          null,
          createElement(Divider),
          createElement(MenuPanel, {
            email: 'a@example.com',
            groups: [
              [{ icon: 'info', id: 'one', label: 'One' }],
              [{ icon: 'info', id: 'two', label: 'Two' }],
            ],
          })
        )
      );
    });
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (name: string) => {
        if (/^border-.*-width$/.test(name)) return '0px';

        return /^border-.*color$/.test(name)
          ? 'rgb(128, 128, 128)'
          : 'rgb(226, 229, 221)';
      },
    } as unknown as CSSStyleDeclaration);

    inlineStyles(['226,229,221']);

    expect(container.querySelectorAll('hr')).toHaveLength(3);
    expect(container.innerHTML).not.toContain('128, 128, 128');
    expect(container.innerHTML).toContain('rgb(226, 229, 221)');
  });
});

describe('measureTranslates', () => {
  it('writes a calc() translate as the px it moves the element, and leaves the rest', () => {
    document.body.innerHTML =
      '<p style="left: 760px; translate: calc(-100% - 14px); top: 216px">A</p><i style="translate: -50%">B</i>';
    const box = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValueOnce({ left: 442, top: 216 } as DOMRect)
      .mockReturnValueOnce({ left: 760, top: 216 } as DOMRect);

    measureTranslates();

    expect(document.body.innerHTML).toBe(
      '<p style="left: 760px; translate: -318px 0px; top: 216px">A</p><i style="translate: -50%">B</i>'
    );
    expect(box).toHaveBeenCalledTimes(2);
  });
});

describe('recordBoardStyles and boardStyles', () => {
  const create = vi.fn<(type: unknown, props?: unknown) => unknown>(type => ({
    type,
  }));

  beforeEach(() => {
    create.mockClear();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    Object.assign(window, { React: { createElement: create } });
  });

  afterEach(() => {
    Reflect.deleteProperty(window, 'React');
    Reflect.deleteProperty(window, 'kinscapeRecorded');
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  const react = () =>
    (window as unknown as { React: { createElement: typeof create } }).React;

  it('records the style object of each element that React creates, and passes the call on', () => {
    recordBoardStyles();

    const made = react().createElement('div', {
      'data-own': 'frame',
      style: { width: 1440 },
    });
    const bare = react().createElement('p', null);

    expect(made).toEqual({ type: 'div' });
    expect(bare).toEqual({ type: 'p' });
    expect(create).toHaveBeenCalledTimes(2);
    expect(boardStyles()).toEqual([
      { own: 'frame', style: { width: 1440 }, tag: 'div' },
    ]);
  });

  it('names a component that has a style object', () => {
    recordBoardStyles();
    react().createElement(() => null, { style: { gap: 6 } });

    expect(boardStyles()).toEqual([
      { own: undefined, style: { gap: 6 }, tag: 'component' },
    ]);
  });

  it('records each [style] element and <style> block of drawn HTML', () => {
    recordBoardStyles();
    react().createElement('div', {
      dangerouslySetInnerHTML: {
        __html:
          '<i data-own="drawing" style="top: 3px">A</i><b style="left: 2px">B</b><style>a{gap:5px}</style><u>C</u>',
      },
    });

    expect(boardStyles()).toEqual([
      { own: 'drawing', style: 'top: 3px', tag: 'i' },
      { own: undefined, style: 'left: 2px', tag: 'b' },
      { style: 'a{gap:5px}', tag: 'style' },
    ]);
  });

  it('ignores a props value that holds no HTML text', () => {
    recordBoardStyles();
    react().createElement('div', { dangerouslySetInnerHTML: {} });
    react().createElement('div', { style: 'width: 5px' });

    expect(boardStyles()).toEqual([]);
  });

  it('reads the elements and blocks of the page, and closureStyles puts createElement back', () => {
    const original = react().createElement;

    recordBoardStyles();

    expect(react().createElement).not.toBe(original);

    document.head.innerHTML =
      '<style data-bundle>.a{width:1px}</style><style>.b{gap:2px}</style>';
    document.body.innerHTML =
      '<p style="margin: 3px" data-own="shape">A</p><i>B</i>';

    expect(boardStyles()).toEqual([
      { own: 'shape', style: 'margin: 3px', tag: 'p' },
      { style: '.b{gap:2px}', tag: 'style' },
    ]);
    expect(closureStyles()).toEqual([]);
    expect(react().createElement).toBe(original);
  });

  it('records after boardStyles only the style that a wrapped board function makes', () => {
    recordBoardStyles();
    boardStyles();

    const { wrap } = (
      window as unknown as {
        kinscapeRecorded: { wrap: (run: () => unknown) => () => unknown };
      }
    ).kinscapeRecorded;

    react().createElement('b', { style: { left: 2 } });
    wrap(() => react().createElement('i', { style: { top: 3 } }))();

    expect(closureStyles()).toEqual([
      { own: undefined, style: { top: 3 }, tag: 'i' },
    ]);
  });

  it('reads only the page when React is not loaded', () => {
    Reflect.deleteProperty(window, 'React');
    recordBoardStyles();
    document.body.innerHTML = '<p style="margin: 3px">A</p>';

    expect(boardStyles()).toEqual([
      { own: undefined, style: 'margin: 3px', tag: 'p' },
    ]);
    expect(closureStyles()).toEqual([]);
  });
});

describe('defineClosure', () => {
  type Close = (value: unknown) => unknown;
  type Closed = {
    list: (() => number | undefined)[];
    nested: { run: () => number };
    no: null;
    when: Date;
  };
  type ClosedElement = { props: { label: string; popup: () => unknown } };

  const closer = (): Close => {
    Object.assign(window, {
      React: {
        cloneElement: (element: object, props: unknown) => ({
          ...element,
          props,
        }),
        createElement: (type: unknown, props?: unknown) => ({ props, type }),
      },
    });
    recordBoardStyles();
    boardStyles();
    defineClosure();

    return (window as unknown as { kinscapeClose: Close }).kinscapeClose;
  };

  afterEach(() => {
    for (const name of ['React', 'kinscapeRecorded', 'kinscapeClose']) {
      Reflect.deleteProperty(window, name);
    }
  });

  it('wraps a function in a list or a plain object, and keeps any other value', () => {
    const close = closer();
    const run = () => 1;
    const when = new Date(0);
    const out = close({
      list: [run, 2],
      nested: { run },
      no: null,
      when,
    }) as Closed;

    expect(out.list[0]).not.toBe(run);
    expect(out.list[0]()).toBe(1);
    expect(out.list[1]).toBe(2);
    expect(out.nested.run).not.toBe(run);
    expect(out.no).toBeNull();
    expect(out.when).toBe(when);
  });

  it('keeps a component type: a class, or a function with a capital name', () => {
    const close = closer();
    const klass = class {};
    const Panel = () => null;

    Object.assign(klass.prototype, { isReactComponent: {} });

    expect(close(klass)).toBe(klass);
    expect(close(Panel)).toBe(Panel);
  });

  it('clones a React element with its function props wrapped', () => {
    const close = closer();
    const popup = () => reactNow().createElement('i', { style: { top: 3 } });
    const element = {
      $$typeof: Symbol.for('react.element'),
      props: { label: 'x', popup },
      type: 'div',
    };
    const out = close(element) as ClosedElement;

    expect(out).not.toBe(element);
    expect(out.props.label).toBe('x');
    expect(out.props.popup).not.toBe(popup);

    out.props.popup();

    expect(closureStyles()).toEqual([
      { own: undefined, style: { top: 3 }, tag: 'i' },
    ]);
  });

  it('keeps an object of another React type', () => {
    const close = closer();
    const memo = { $$typeof: Symbol.for('react.memo'), type: () => null };

    expect(close(memo)).toBe(memo);
  });
});

describe('pageHtml', () => {
  beforeEach(() => {
    defineValueHelpers();
  });

  it('writes var() in a <style> block out as the root values', () => {
    document.head.innerHTML =
      '<title>T</title><style>a:focus-visible{outline:var(--focus-width) solid;outline-offset:var(--focus-offset)}</style><style data-root>:root{--focus-width:2px;--focus-offset:2px}</style>';
    document.body.innerHTML = '<x-dc><a>A</a></x-dc>';

    expect(pageHtml()).toBe(
      '<!doctype html>\n<html><head><title>T</title><link rel="stylesheet" href="fonts.css"><style>a:focus-visible{outline:2px solid;outline-offset:2px}</style></head><body><a>A</a></body></html>\n'
    );
  });

  it("writes var() in style attributes out as the root's values, then resolves calc()", () => {
    document.head.innerHTML = '<title>T</title>';
    document.body.innerHTML =
      '<x-dc><p style="margin-top: var(--gap); width: calc(var(--gap) + 32px)">A</p></x-dc>';
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (name: string) => (name === '--gap' ? ' 8px ' : '40px'),
    } as unknown as CSSStyleDeclaration);

    expect(pageHtml()).toBe(
      '<!doctype html>\n<html><head><title>T</title><link rel="stylesheet" href="fonts.css"></head><body><p style="margin-top: 8px; width: 40px;">A</p></body></html>\n'
    );
  });

  it('writes a var() of a style attribute as the value that its own element holds', () => {
    document.head.innerHTML = '<title>T</title>';
    document.body.innerHTML =
      '<x-dc><div id="p" style="--point-x: 863px; left: var(--point-x); top: var(--gap)">A</div></x-dc>';
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      element =>
        ({
          getPropertyValue: (name: string) => {
            if (name === '--gap') return ' 8px ';

            return name === '--point-x' && element.id === 'p' ? ' 863px ' : '';
          },
        }) as unknown as CSSStyleDeclaration
    );

    expect(pageHtml()).toContain('left: 863px; top: 8px');
  });

  it('writes a value from <style data-root> and removes that element', () => {
    document.head.innerHTML =
      '<title>T</title><style data-root>:root{--size:0.9375rem;}</style>';
    document.body.innerHTML =
      '<x-dc><p style="font-size: var(--size)">A</p></x-dc>';

    expect(pageHtml()).toBe(
      '<!doctype html>\n<html><head><title>T</title><link rel="stylesheet" href="fonts.css"></head><body><p style="font-size: 0.9375rem">A</p></body></html>\n'
    );
  });

  it.each([
    [
      'keeps a board element that has a data-root attribute',
      '<p data-root="">A</p>',
      '<p data-root="">A</p>',
    ],
    [
      'unwraps <x-import>, keeping a box for the one that places its slot',
      '<x-import component-from-global-scope="K.B"><b>A</b></x-import><x-import style="width: 5px"><i>B</i></x-import>',
      '<b>A</b><div style="width: 5px;"><i>B</i></div>',
    ],
    [
      'sets each http and https link to # and keeps the others',
      '<a href="https://example.com/a">A</a><a href="http://example.com/b">B</a><a href="#a">C</a><a href="/people">D</a><a>E</a>',
      '<a href="#">A</a><a href="#">B</a><a href="#a">C</a><a href="/people">D</a><a>E</a>',
    ],
  ])('%s', (_, board, body) => {
    document.head.innerHTML = '<title>T</title>';
    document.body.innerHTML = `<x-dc>${board}</x-dc>`;

    expect(pageHtml()).toBe(
      `<!doctype html>\n<html><head><title>T</title><link rel="stylesheet" href="fonts.css"></head><body>${body}</body></html>\n`
    );
  });

  it('writes var(--name, fallback) as the root value, or as the fallback if :root has none', () => {
    document.head.innerHTML =
      '<title>T</title><style>a{margin:var(--set, 1px) var(--unset, calc(1px + 1px))}</style>';
    document.body.innerHTML = '<x-dc><a>A</a></x-dc>';
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (name: string) => (name === '--set' ? ' 8px ' : ''),
    } as unknown as CSSStyleDeclaration);

    expect(pageHtml()).toContain(
      '<style>a{margin:8px calc(1px + 1px)}</style>'
    );
  });

  it('throws on a var() with no value on :root', () => {
    document.head.innerHTML = '<title>T</title>';
    document.body.innerHTML =
      '<x-dc><p style="margin-top: var(--gap)">A</p></x-dc>';
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: () => ' ',
    } as unknown as CSSStyleDeclaration);

    expect(pageHtml).toThrow('--gap has no value on :root');
  });

  it('strips scripts and links, unwraps x-dc, resolves calc() and loads fonts.css', () => {
    document.head.innerHTML =
      '<title>T</title><link rel="stylesheet" href="x.css"><script>1</script>';
    document.body.innerHTML =
      '<x-dc><p style="width: calc(10px + 20px)">A</p><i style="color: red">B</i></x-dc><script type="text/x-dc"></script>';
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: () => '30px',
    } as unknown as CSSStyleDeclaration);

    expect(pageHtml()).toBe(
      '<!doctype html>\n<html><head><title>T</title><link rel="stylesheet" href="fonts.css"></head><body><p style="width: 30px;">A</p><i style="color: red">B</i></body></html>\n'
    );
  });

  it('rejects a page without a title', () => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';

    expect(() => pageHtml()).toThrow('The board has no <title>');
  });
});

describe('clipPage', () => {
  const CLIP = { height: 120, width: 800, x: 0, y: 780 };
  const VIEWPORT = { height: 900, width: 800 };

  it('moves the page into a box of the viewport size, in an outer box of the clip size', () => {
    document.body.innerHTML = '<p>A</p><i>B</i>';

    clipPage({ clip: CLIP, viewport: VIEWPORT });

    expect(document.body.innerHTML).toBe(
      '<div style="height: 120px; overflow: hidden; width: 800px;"><div style="height: 900px; left: 0px; position: relative; top: -780px; width: 800px;"><p>A</p><i>B</i></div></div>'
    );
  });

  it('throws on an element with position: fixed and leaves the page as it is', () => {
    const page =
      '<p>A</p><div><i style="position: fixed; top: 0px">B</i></div>';

    document.body.innerHTML = page;

    expect(() => clipPage({ clip: CLIP, viewport: VIEWPORT })).toThrow(
      'The clip does not move an element with position: fixed'
    );
    expect(document.body.innerHTML).toBe(page);
  });

  it('moves the box left by x and up by y', () => {
    document.body.innerHTML = '<p>A</p>';

    clipPage({
      clip: { height: 50, width: 60, x: 30, y: 40 },
      viewport: VIEWPORT,
    });

    expect(
      document.body.querySelector<HTMLElement>('div div')?.style.cssText
    ).toBe(
      'height: 900px; left: -30px; position: relative; top: -40px; width: 800px;'
    );
  });
});

describe('exportSnapshots', () => {
  const snapshots: CanvasSnapshot[] = [
    { file: 'A.dc.html', name: 'a', viewport: DESKTOP },
    { file: 'B.dc.html', name: 'b', viewport: DESKTOP },
  ];

  const page = (body: string) =>
    `<!doctype html>\n<html><head><title>T</title></head><body>${body}</body></html>\n`;

  const setup = (a = '<p style="color: #18211b">A</p>') => {
    put(
      'design/canvas/export.json',
      JSON.stringify({ icon: '/_blob/i', links: {}, snapshots })
    );
    put('design/canvas/project/A.dc.html', `<img src="/_blob/i">${a}`);
    put('design/canvas/project/B.dc.html', '<a href="A.dc.html">A</a>');
    put('design/kinscape.tokens.json', '{ "ink": "#18211b" }');
    put('.prettierrc.json', '{ "useTabs": true }');
  };

  const expected = async (body: string) =>
    format(page(body), { filepath: 'x.html', useTabs: true });

  const drawn = (html: string, styles: BoardStyle[] = []) => ({
    html: page(html),
    styles,
  });
  const render = vi.fn(async (html: string) => drawn(html));

  it('writes each snapshot, formatted with the root Prettier config', async () => {
    setup();

    const icon = pathToFileURL(resolve(root, 'app/icon0.svg')).href;

    expect(await exportSnapshots(root, [], { render })).toEqual(['a', 'b']);
    expect(render).toHaveBeenCalledWith(
      `<img src="${icon}"><p style="color: #18211b">A</p>`,
      snapshots[0],
      ['24,33,27']
    );
    expect(readFileSync(join(root, 'design/source/a.html'), 'utf8')).toBe(
      await expected(
        '<img src="../../app/icon0.svg"><p style="color: #18211b">A</p>'
      )
    );
    expect(readFileSync(join(root, 'design/source/b.html'), 'utf8')).toBe(
      await expected('<a href="a.html">A</a>')
    );
  });

  it('returns only the snapshots whose bytes changed', async () => {
    setup();
    put('design/source/b.html', await expected('<a href="a.html">A</a>'));

    expect(await exportSnapshots(root, [], { render })).toEqual(['a']);
  });

  it('exports only the named snapshots', async () => {
    setup();

    const only = vi.fn(async (html: string) => drawn(html));

    expect(await exportSnapshots(root, ['b'], { render: only })).toEqual(['b']);
    expect(only).toHaveBeenCalledOnce();
  });

  it('rejects a name with no snapshot', async () => {
    setup();

    await expect(exportSnapshots(root, ['c', 'a'], { render })).rejects.toThrow(
      'No snapshot named: c'
    );
  });

  it('writes nothing and names the board and colour when a colour is not a token', async () => {
    setup('<p style="color: #123456">A</p>');

    await expect(exportSnapshots(root, [], { render })).rejects.toThrow(
      'A.dc.html → a.html: #123456 is not in design/kinscape.tokens.json'
    );
    expect(existsSync(join(root, 'design/source'))).toBe(false);
  });

  describe('the sizes that a board writes', () => {
    const styled = (styles: BoardStyle[]) =>
      vi.fn(async (html: string) => drawn(html, styles));

    it('writes nothing and names the board and element when a size is not a token', async () => {
      setup();

      await expect(
        exportSnapshots(root, [], {
          render: styled([{ style: 'padding: 13px', tag: 'div' }]),
        })
      ).rejects.toThrow(
        'A.dc.html: div style="padding: 13px": padding 13px is not a token'
      );
      expect(existsSync(join(root, 'design/source'))).toBe(false);
    });

    it('names a problem once for a board that two snapshots draw', async () => {
      setup();
      put(
        'design/canvas/export.json',
        JSON.stringify({
          icon: '/_blob/i',
          links: {},
          snapshots: [
            { file: 'A.dc.html', name: 'a', viewport: DESKTOP },
            { file: 'A.dc.html', name: 'b', viewport: DESKTOP },
          ],
        })
      );

      const error = await exportSnapshots(root, [], {
        render: styled([{ style: 'gap: 6px', tag: 'div' }]),
      }).catch((caught: Error) => caught.message);

      expect(String(error).match(/gap 6px/g)).toHaveLength(1);
    });

    it('logs no data-own line', async () => {
      setup();

      const own = styled([
        { own: 'frame', style: 'width: 1440px', tag: 'div' },
      ]);
      const logged = vi.spyOn(console, 'log').mockImplementation(() => {});

      await exportSnapshots(root, ['a'], { render: own });

      expect(logged).not.toHaveBeenCalled();
      logged.mockRestore();
    });

    // NFR-05, NFR-06
    it('names a px literal inside a calc() that holds a var()', async () => {
      setup();

      const error = await exportSnapshots(root, ['a'], {
        render: styled([
          { style: 'width: calc(100% - var(--a) - 37px)', tag: 'div' },
        ]),
      }).catch((caught: Error) => caught.message);

      expect(String(error)).toContain('width 37px');
    });

    it('passes a size that is var(--token)', async () => {
      setup();

      expect(
        await exportSnapshots(root, ['a'], {
          render: styled([
            { style: 'padding: var(--space-inset-m)', tag: 'p' },
          ]),
        })
      ).toEqual(['a']);
    });
  });

  describe('a clip', () => {
    const clipped = (clip: CanvasSnapshot['clip']) => {
      setup();
      put(
        'design/canvas/export.json',
        JSON.stringify({
          icon: '/_blob/i',
          links: {},
          snapshots: [
            { clip, file: 'A.dc.html', name: 'a', viewport: DESKTOP },
            { file: 'B.dc.html', name: 'b', viewport: DESKTOP },
          ],
        })
      );
    };

    it('reaches render in the snapshot', async () => {
      const clip = { height: 120, width: 1440, x: 0, y: 780 };
      const seen = vi.fn(async (html: string) => drawn(html));

      clipped(clip);
      await exportSnapshots(root, ['a'], { render: seen });

      expect(seen).toHaveBeenCalledWith(
        expect.any(String),
        { clip, file: 'A.dc.html', name: 'a', viewport: DESKTOP },
        expect.any(Array)
      );
    });

    it('is the same as no clip when it covers the viewport', async () => {
      clipped({ ...DESKTOP, x: 0, y: 0 });

      expect(await exportSnapshots(root, ['a'], { render })).toEqual(['a']);
    });

    it.each([
      ['x', { height: 100, width: 100, x: -1, y: 0 }],
      ['y', { height: 100, width: 100, x: 0, y: -1 }],
      ['no width', { height: 100, width: 0, x: 0, y: 0 }],
      ['no height', { height: 0, width: 100, x: 0, y: 0 }],
      ['right edge', { height: 100, width: 100, x: 1341, y: 0 }],
      ['bottom edge', { height: 100, width: 100, x: 0, y: 801 }],
    ])(
      'writes nothing and names the snapshot when its clip is not inside the viewport: %s',
      async (_name, clip) => {
        const only = vi.fn(async (html: string) => drawn(html));

        clipped(clip);

        await expect(
          exportSnapshots(root, [], { render: only })
        ).rejects.toThrow('a: the clip is not inside the viewport');
        expect(only).not.toHaveBeenCalled();
        expect(existsSync(join(root, 'design/source'))).toBe(false);
      }
    );

    it('is not read for a snapshot that is not named', async () => {
      clipped({ height: 0, width: 0, x: 0, y: 0 });

      expect(await exportSnapshots(root, ['b'], { render })).toEqual(['b']);
    });
  });

  it('loads the design system from files for a board that uses <x-import>', async () => {
    setup();
    put(
      'design/canvas/project/A.dc.html',
      '<link rel="stylesheet" href="ds/kinscape/components/bundle.css"><script src="ds/kinscape/components/bundle.js"></script><script src="./board-helpers.js"></script><x-import component-from-global-scope="K.B"></x-import>'
    );
    put('design/canvas/project/ds/kinscape/components/bundle.css', '.a{}');
    put(
      'design/canvas/project/ds/kinscape/tokens.css',
      '@font-face{font-family:f;src:url(f.woff2)}.t{color:red}'
    );

    const seen = vi.fn();
    const url = (path: string) => pathToFileURL(resolve(root, path)).href;

    await exportSnapshots(root, ['a'], {
      render: async html => {
        seen(html);

        return drawn('<p style="color: #18211b">A</p>');
      },
    });

    expect(seen).toHaveBeenCalledWith(
      [
        '<style data-bundle>.t{color:red}\n.a{}</style>',
        `<script src="${url('node_modules/react-18/umd/react.production.min.js')}"></script>`,
        `<script src="${url('node_modules/react-dom-18/umd/react-dom.production.min.js')}"></script>`,
        `<script src="${url('design/canvas/project/ds/kinscape')}/components/bundle.js"></script>`,
        `<script src="${url('design/canvas/project/board-helpers.js')}"></script>`,
        '<x-import component-from-global-scope="K.B"></x-import>',
      ].join('')
    );
  });
});
