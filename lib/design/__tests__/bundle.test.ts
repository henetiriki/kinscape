import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  bundleEntry,
  bundleHeader,
  checkScript,
  checkStyle,
  checkTypes,
  CONTROLS,
  fontNames,
  gatherTypes,
  JSX_SHIM,
} from '@ks/lib/design/bundle.mts';

const NAMES = CONTROLS.map(({ name }) => name);

describe('CONTROLS', () => {
  it('lists the 67 shared controls, each from a file that exists', () => {
    expect(NAMES).toEqual([
      'Button',
      'IconButton',
      'Chip',
      'ChipGroup',
      'Segmented',
      'Tabs',
      'TextLink',
      'ArrowLink',
      'KeyHint',
      'ActionBar',
      'RemovableChip',
      'PersonRow',
      'RelationshipRow',
      'PickerRow',
      'TextField',
      'LookupField',
      'TextAreaField',
      'Checkbox',
      'CheckboxField',
      'DateField',
      'FuzzyDateField',
      'PersonField',
      'PersonFieldList',
      'PlaceNameRow',
      'SelectField',
      'TokenField',
      'SearchBar',
      'ZoomControls',
      'LayersButton',
      'AddPinButton',
      'DateDock',
      'Legend',
      'CountMarker',
      'OceanGroup',
      'OceanList',
      'PinFan',
      'PinRow',
      'PersonPanel',
      'PersonSheet',
      'EventGlyph',
      'Panel',
      'LayerGroup',
      'EventWindowField',
      'FilterFields',
      'SourcesList',
      'Credits',
      'Alert',
      'Toast',
      'Banner',
      'Callout',
      'NoticeCard',
      'ProgressBar',
      'LoadingBar',
      'LoadingField',
      'Avatar',
      'Divider',
      'Icon',
      'Surface',
      'Text',
      'Wordmark',
      'PageHeader',
      'BackLink',
      'Menu',
      'MenuPanel',
      'Popup',
      'PinPopup',
      'PlacedPopup',
      'ClickPopup',
      'PlacedPinPopup',
      'ChainRows',
      'PlaceRow',
      'SearchResults',
      'LookupCredit',
      'BottomSheet',
      'Modal',
      'Dialog',
      'DialogPanel',
      'Sheet',
      'SheetPanel',
      'ColumnLayout',
      'SignInLayout',
      'MapLayout',
    ]);
    expect(CONTROLS.filter(({ path }) => !existsSync(path))).toEqual([]);
  });
});

const ROLE_FOLDERS = [
  'actions',
  'feedback',
  'forms',
  'foundation',
  'layout',
  'overlays',
].map(role => `app/components/${role}`);

const EXCLUDED: { path: string; reason: string }[] = [
  {
    path: 'app/components/actions/DateText.tsx',
    reason: 'An inner part of PersonRow, RelationshipRow and PickerRow.',
  },
  {
    path: 'app/components/actions/RowName.tsx',
    reason: 'The name that RelationshipRow and PickerRow share.',
  },
  {
    path: 'app/components/forms/FieldLabel.tsx',
    reason: 'The label that TextField and SelectField share.',
  },
  {
    path: 'app/components/forms/useFieldMessage.tsx',
    reason:
      'The message and the ids that TextField, SelectField and TextAreaField share.',
  },
  {
    path: 'app/components/foundation/Pointer.tsx',
    reason: 'The pointer that Popup and Callout share.',
  },
  {
    path: 'app/components/overlays/EventOverline.tsx',
    reason: 'The Event type line that PinPopup and PinRow share.',
  },
  {
    path: 'app/components/overlays/PlacedAt.tsx',
    reason: 'The wrapper that Popup and PinPopup share to sit at a map point.',
  },
];

/** The `.tsx` files in a folder and its subfolders, except `__tests__`. */
const sourceFiles = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = `${folder}/${entry.name}`;

    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : sourceFiles(path);
    }

    return path.endsWith('.tsx') ? [path] : [];
  });

describe('CONTROLS coverage', () => {
  it('has every shared component file in CONTROLS or EXCLUDED', () => {
    const known = new Set([
      ...CONTROLS.map(({ path }) => path),
      ...EXCLUDED.map(({ path }) => path),
    ]);

    expect(
      ROLE_FOLDERS.flatMap(sourceFiles).filter(path => !known.has(path))
    ).toEqual([]);
  });

  it('has only EXCLUDED paths that exist and are not in CONTROLS', () => {
    const controlPaths = new Set(CONTROLS.map(({ path }) => path));

    expect(
      EXCLUDED.filter(
        ({ path }) => !existsSync(path) || controlPaths.has(path)
      ).map(({ path }) => path)
    ).toEqual([]);
  });
});

describe('fontNames', () => {
  it('sets each font token variable to its first family, quoted', () => {
    expect(
      fontNames({
        colour: { ink: '#000000' },
        font: {
          body: "'Public Sans', system-ui, sans-serif",
          mono: "'JetBrains Mono', monospace",
        },
      })
    ).toBe(
      [
        ':root {',
        "  --next-font-public-sans: 'Public Sans';",
        "  --next-font-jetbrains-mono: 'JetBrains Mono';",
        '}',
        '',
      ].join('\n')
    );
  });

  it('is an empty block when no token is a font', () => {
    expect(fontNames({ colour: { ink: '#000000' } })).toBe(':root {\n}\n');
  });

  it('lists a family once', () => {
    expect(
      fontNames({ font: { a: "'X Y', serif", b: "'X Y', sans-serif" } })
    ).toBe(":root {\n  --next-font-x-y: 'X Y';\n}\n");
  });
});

describe('bundleHeader', () => {
  it('is the @ds-bundle comment with each name in order', () => {
    expect(bundleHeader(['A', 'B'])).toBe(
      '/* @ds-bundle: {"format":4,"namespace":"KinScape","components":[{"name":"A"},{"name":"B"}]} */'
    );
  });

  it('rejects a name that is not an ASCII identifier', () => {
    expect(() => bundleHeader(['Ok', '1bad'])).toThrow(
      'Control name 1bad is not an ASCII identifier'
    );
  });
});

describe('bundleEntry', () => {
  it('re-exports each control from its file under root', () => {
    const lines = CONTROLS.map(
      ({ name, path }) => `export { ${name} } from '/repo/${path}';`
    );

    expect(bundleEntry('/repo')).toBe(`${lines.join('\n')}\n`);
  });
});

describe('JSX_SHIM', () => {
  it('builds elements with createElement, spreading static children', () => {
    expect(JSX_SHIM).toContain("from 'react'");
    expect(JSX_SHIM).toContain('export const jsxs');
    expect(JSX_SHIM).toContain('export { Fragment }');
  });
});

describe('checkScript', () => {
  it('passes a small clean script', () => {
    expect(() => checkScript('window.KinScape = {};')).not.toThrow();
  });

  it.each([
    ['</script', 'x = "</script>"', 'bundle.js holds "</script"'],
    ['<!--', 'x = "<!--"', 'bundle.js holds "<!--"'],
    ['</SCRIPT', 'x = "</SCRIPT>"', 'bundle.js holds "</script"'],
    ['size', 'x'.repeat(6 * 1024 * 1024 + 1), 'bundle.js is over 6 MB'],
    ['bytes', 'é'.repeat(3 * 1024 * 1024 + 1), 'bundle.js is over 6 MB'],
  ])('fails on %s', (_name, code, message) => {
    expect(() => checkScript(code)).toThrow(message);
  });
});

describe('checkStyle', () => {
  it('passes a small clean stylesheet', () => {
    expect(() => checkStyle('a { color: red }')).not.toThrow();
  });

  it.each([
    [
      '</style',
      'a::after { content: "</style>" }',
      'bundle.css holds "</style"',
    ],
    ['size', 'x'.repeat(2 * 1024 * 1024 + 1), 'bundle.css is over 2 MB'],
  ])('fails on %s', (_name, css, message) => {
    expect(() => checkStyle(css)).toThrow(message);
  });
});

describe('checkTypes', () => {
  it('fails over 1.5 MB', () => {
    expect(() => checkTypes('x')).not.toThrow();
    expect(() => checkTypes('x'.repeat(1.5 * 1024 * 1024 + 1))).toThrow(
      'index.d.ts is over 1.5 MB'
    );
  });
});

describe('gatherTypes', () => {
  const controls = [
    { name: 'One', path: 'a/One.tsx' },
    { name: 'Two', path: 'a/Two.tsx' },
  ];
  const declarations = {
    '/r/a/One.d.ts': [
      "import type { ReactNode } from 'react';",
      "import type { Kind } from './types';",
      'export declare const One: (p: {',
      '    kind: Kind;',
      '    children: ReactNode;',
      '}) => null;',
      '',
    ].join('\n'),
    '/r/a/Two.d.ts': [
      "import type { ComponentProps, ReactNode } from 'react';",
      "import * as Other from 'other';",
      "import type { Kind } from '@ks/a/types';",
      "import type { One } from './One';",
      "import type { } from 'react';",
      'export declare const Two: (p: {',
      '    kind: Kind;',
      '    children: ReactNode;',
      '}) => null;',
      'export declare const Extra: number;',
      'export {};',
      '',
    ].join('\n'),
    '/r/a/types.d.ts':
      "export type Kind = 'x' | 'y';\nexport declare const MARKS: string[];\n",
    '/r/a/unused.d.ts': 'export type Unused = 1;\n',
  };

  it('writes the external imports once, then the shared types, then each control with its Props', () => {
    expect(gatherTypes('/r', controls, declarations)).toBe(
      [
        "import * as Other from 'other';",
        "import type { ComponentProps, ReactNode } from 'react';",
        '',
        "export type Kind = 'x' | 'y';",
        'declare const MARKS: string[];',
        '',
        'export declare const One: (p: {',
        '    kind: Kind;',
        '    children: ReactNode;',
        '}) => null;',
        'export type OneProps = Parameters<typeof One>[0];',
        '',
        'export declare const Two: (p: {',
        '    kind: Kind;',
        '    children: ReactNode;',
        '}) => null;',
        'declare const Extra: number;',
        'export type TwoProps = Parameters<typeof Two>[0];',
        '',
        'export {};',
        '',
      ].join('\n')
    );
  });

  it('fails naming a missing declaration', () => {
    expect(() =>
      gatherTypes('/r', controls, {
        '/r/a/One.d.ts': "import type { K } from './missing';\nexport {};\n",
        '/r/a/Two.d.ts': '',
      })
    ).toThrow('No declaration for ./missing imported by /r/a/One');
    expect(() => gatherTypes('/r', controls, {})).toThrow(
      'No declaration for a/One.tsx'
    );
  });

  it('reads a #ks/ import as a repo path, like @ks/', () => {
    const own = {
      '/r/a/One.d.ts':
        "import type { Kind } from '#ks/a/types';\nexport declare const One: (p: { kind: Kind }) => null;\n",
      '/r/a/Two.d.ts': 'export declare const Two: null;\n',
      '/r/a/types.d.ts': "export type Kind = 'x';\n",
    };

    expect(gatherTypes('/r', controls, own)).toContain(
      "export type Kind = 'x';"
    );
    expect(() =>
      gatherTypes('/r', controls, {
        ...own,
        '/r/a/One.d.ts':
          "import type { K } from '#ks/a/missing';\nexport {};\n",
      })
    ).toThrow('No declaration for #ks/a/missing imported by /r/a/One');
  });
});
