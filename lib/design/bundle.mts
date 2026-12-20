/** The pieces of the shared controls' bundle for the Design System (Spec #449). */

import { dirname, resolve } from 'node:path';

import type { Control, Tree } from '#ks/lib/design/types.ts';

import { familyName, fontVariable } from '#ks/lib/design/css.mts';

const MB = 1024 * 1024;
const IMPORT = /^import [\s\S]*?from '([^']+)';\n?/gm;

/** The global the bundle sets, and the files a canvas loads, under `components/`. */
export const NAMESPACE = 'KinScape';
export const BUNDLE_CSS = 'bundle.css';
export const BUNDLE_JS = 'bundle.js';

/** The shared controls (Spec #448, Chores #689 and #691), in display order. A control can share a file with its panel (`Menu`, `Dialog`, `Sheet`) or its part (`RemovableChip` in `Chip`). */
export const CONTROLS: Control[] = [
  { name: 'Button', path: 'app/components/actions/Button.tsx' },
  { name: 'IconButton', path: 'app/components/actions/IconButton.tsx' },
  { name: 'Chip', path: 'app/components/actions/Chip.tsx' },
  { name: 'ChipGroup', path: 'app/components/actions/ChipGroup.tsx' },
  { name: 'Segmented', path: 'app/components/actions/Segmented.tsx' },
  { name: 'Tabs', path: 'app/components/actions/Tabs.tsx' },
  { name: 'TextLink', path: 'app/components/actions/TextLink.tsx' },
  { name: 'ArrowLink', path: 'app/components/actions/ArrowLink.tsx' },
  { name: 'KeyHint', path: 'app/components/actions/KeyHint.tsx' },
  { name: 'ActionBar', path: 'app/components/actions/ActionBar.tsx' },
  { name: 'RemovableChip', path: 'app/components/actions/Chip.tsx' },
  { name: 'PersonRow', path: 'app/components/actions/PersonRow.tsx' },
  {
    name: 'RelationshipRow',
    path: 'app/components/actions/RelationshipRow.tsx',
  },
  { name: 'PickerRow', path: 'app/components/actions/PickerRow.tsx' },
  { name: 'TextField', path: 'app/components/forms/TextField.tsx' },
  { name: 'LookupField', path: 'app/components/forms/LookupField.tsx' },
  { name: 'TextAreaField', path: 'app/components/forms/TextAreaField.tsx' },
  { name: 'Checkbox', path: 'app/components/forms/Checkbox.tsx' },
  { name: 'CheckboxField', path: 'app/components/forms/CheckboxField.tsx' },
  { name: 'DateField', path: 'features/map/components/DateField.tsx' },
  {
    name: 'FuzzyDateField',
    path: 'features/people/components/FuzzyDateField.tsx',
  },
  { name: 'PersonField', path: 'features/people/components/PersonField.tsx' },
  {
    name: 'PersonFieldList',
    path: 'features/people/components/PersonField.tsx',
  },
  {
    name: 'PlaceNameRow',
    path: 'features/people/components/PlaceNameRow.tsx',
  },
  { name: 'SelectField', path: 'app/components/forms/SelectField.tsx' },
  { name: 'TokenField', path: 'app/components/forms/TokenField.tsx' },
  { name: 'SearchBar', path: 'features/map/components/SearchBar.tsx' },
  { name: 'ZoomControls', path: 'features/map/components/ZoomControls.tsx' },
  { name: 'LayersButton', path: 'features/map/components/LayersButton.tsx' },
  { name: 'AddPinButton', path: 'features/map/components/AddPinButton.tsx' },
  { name: 'DateDock', path: 'features/map/components/DateDock.tsx' },
  { name: 'Legend', path: 'features/map/components/Legend.tsx' },
  { name: 'CountMarker', path: 'features/map/components/CountMarker.tsx' },
  { name: 'OceanGroup', path: 'features/map/components/CountMarker.tsx' },
  { name: 'OceanList', path: 'features/map/components/OceanList.tsx' },
  { name: 'PinFan', path: 'features/map/components/PinFan.tsx' },
  { name: 'PinRow', path: 'features/map/components/PinRow.tsx' },
  { name: 'PersonPanel', path: 'features/map/components/PersonPanel.tsx' },
  { name: 'PersonSheet', path: 'features/map/components/PersonPanel.tsx' },
  { name: 'EventGlyph', path: 'lib/ui/EventGlyph.tsx' },
  { name: 'Panel', path: 'features/map/components/Panel.tsx' },
  { name: 'LayerGroup', path: 'features/map/components/LayerGroup.tsx' },
  {
    name: 'EventWindowField',
    path: 'features/map/components/EventWindowField.tsx',
  },
  { name: 'FilterFields', path: 'features/map/components/FilterFields.tsx' },
  { name: 'SourcesList', path: 'features/map/components/SourcesDialog.tsx' },
  { name: 'Credits', path: 'features/map/components/Credits.tsx' },
  { name: 'Alert', path: 'app/components/feedback/Alert.tsx' },
  { name: 'Toast', path: 'app/components/feedback/Toast.tsx' },
  { name: 'Banner', path: 'app/components/feedback/Banner.tsx' },
  { name: 'Callout', path: 'app/components/feedback/Callout.tsx' },
  { name: 'NoticeCard', path: 'app/components/feedback/NoticeCard.tsx' },
  { name: 'ProgressBar', path: 'app/components/feedback/ProgressBar.tsx' },
  { name: 'LoadingBar', path: 'app/components/feedback/LoadingBar.tsx' },
  { name: 'LoadingField', path: 'app/components/feedback/LoadingField.tsx' },
  { name: 'Avatar', path: 'app/components/foundation/Avatar.tsx' },
  { name: 'Divider', path: 'app/components/foundation/Divider.tsx' },
  { name: 'Icon', path: 'app/components/foundation/Icon.tsx' },
  { name: 'Surface', path: 'app/components/foundation/Surface.tsx' },
  { name: 'Text', path: 'app/components/foundation/Text.tsx' },
  { name: 'Wordmark', path: 'app/components/foundation/Wordmark.tsx' },
  { name: 'PageHeader', path: 'app/components/foundation/PageHeader.tsx' },
  { name: 'BackLink', path: 'app/components/foundation/PageHeader.tsx' },
  { name: 'Menu', path: 'app/components/overlays/Menu.tsx' },
  { name: 'MenuPanel', path: 'app/components/overlays/Menu.tsx' },
  { name: 'Popup', path: 'app/components/overlays/Popup.tsx' },
  { name: 'PinPopup', path: 'app/components/overlays/PinPopup.tsx' },
  { name: 'PlacedPopup', path: 'app/components/overlays/Popup.tsx' },
  { name: 'ClickPopup', path: 'app/components/overlays/ClickPopup.tsx' },
  { name: 'PlacedPinPopup', path: 'app/components/overlays/PinPopup.tsx' },
  { name: 'ChainRows', path: 'app/components/overlays/ChainRows.tsx' },
  { name: 'PlaceRow', path: 'app/components/overlays/PlaceRow.tsx' },
  { name: 'SearchResults', path: 'app/components/overlays/SearchResults.tsx' },
  { name: 'LookupCredit', path: 'app/components/overlays/LookupCredit.tsx' },
  { name: 'BottomSheet', path: 'app/components/overlays/BottomSheet.tsx' },
  { name: 'Modal', path: 'app/components/overlays/Modal.tsx' },
  { name: 'Dialog', path: 'app/components/overlays/Dialog.tsx' },
  { name: 'DialogPanel', path: 'app/components/overlays/Dialog.tsx' },
  { name: 'Sheet', path: 'app/components/overlays/Sheet.tsx' },
  { name: 'SheetPanel', path: 'app/components/overlays/Sheet.tsx' },
  { name: 'ColumnLayout', path: 'app/components/layout/ColumnLayout.tsx' },
  { name: 'SignInLayout', path: 'app/components/layout/SignInLayout.tsx' },
  { name: 'MapLayout', path: 'app/components/layout/MapLayout.tsx' },
];

/**
 * A `:root` block that sets each `--next-font-*` variable the tokens use to its first
 * family. The app gets them from `next/font`; a canvas page has no such loader.
 */
export const fontNames = (tokens: Tree): string => {
  const families = Object.values((tokens.font ?? {}) as Tree).map(stack =>
    familyName(String(stack))
  );

  return [
    ':root {',
    ...[...new Set(families)].map(
      family => `  ${fontVariable(family)}: '${family}';`
    ),
    '}',
    '',
  ].join('\n');
};

/** Line 1 of `bundle.js`: the type's `@ds-bundle` header listing `names`. */
export const bundleHeader = (names: string[]): string => {
  const bad = names.find(name => !/^[A-Za-z_$][\w$]*$/.test(name));

  if (bad !== undefined) {
    throw new Error(`Control name ${bad} is not an ASCII identifier`);
  }

  const components = JSON.stringify(names.map(name => ({ name })));

  // The type reads the keys in this order, which sorted keys would change.
  return `/* @ds-bundle: {"format":4,"namespace":"${NAMESPACE}","components":${components}} */`;
};

/** The bundle's entry module: each control, re-exported from its file under `root`. */
export const bundleEntry = (root: string): string => {
  const lines = CONTROLS.map(
    ({ name, path }) => `export { ${name} } from '${root}/${path}';`
  );

  return `${lines.join('\n')}\n`;
};

/**
 * `react/jsx-runtime` for a page that has only `window.React`. `jsxs` spreads its children,
 * as React's own does, so a static list needs no keys.
 */
export const JSX_SHIM = `import { createElement, Fragment } from 'react';

const make = (type, props, key, spread) => {
  const { children, ...rest } = props;
  const config = key === undefined ? rest : { ...rest, key };

  if (children === undefined) return createElement(type, config);

  return spread
    ? createElement(type, config, ...children)
    : createElement(type, config, children);
};

export const jsx = (type, props, key) => make(type, props, key, false);
export const jsxs = (type, props, key) => make(type, props, key, true);
export { Fragment };
`;

const check = (file: string, text: string, banned: string[], max: number) => {
  // HTML closes tags in any case.
  const lower = text.toLowerCase();

  for (const string of banned) {
    if (lower.includes(string)) {
      throw new Error(`${file} holds "${string}"`);
    }
  }

  if (Buffer.byteLength(text) > max) {
    throw new Error(`${file} is over ${max / MB} MB`);
  }
};

/** Throws if `bundle.js` could end its `<script>` or is over 6 MB. */
export const checkScript = (code: string): void =>
  check(BUNDLE_JS, code, ['</script', '<!--'], 6 * MB);

/** Throws if `bundle.css` could end its `<style>` or is over 2 MB. */
export const checkStyle = (css: string): void =>
  check(BUNDLE_CSS, css, ['</style'], 2 * MB);

/** Throws if `index.d.ts` is over 1.5 MB. */
export const checkTypes = (text: string): void =>
  check('index.d.ts', text, [], 1.5 * MB);

const stem = (file: string): string =>
  file.replace(/\.d\.[cm]?ts$/, '').replace(/\.[cm]?[jt]sx?$/, '');

/** What the reading of the declarations collects: its imports and the files still to read. */
type Gathering = {
  byStem: Map<string, string>;
  controlStems: string[];
  external: Set<string>;
  queue: string[];
  root: string;
  types: Map<string, Set<string>>;
};

// A repo import: queues the declaration file it names, unless that file is a control.
const gatherLocal = (state: Gathering, file: string, specifier: string) => {
  const target = stem(
    specifier.startsWith('.')
      ? resolve(dirname(file), specifier)
      : resolve(state.root, specifier.slice(4))
  );

  if (!state.byStem.has(target)) {
    throw new Error(`No declaration for ${specifier} imported by ${file}`);
  }

  if (!state.controlStems.includes(target)) state.queue.push(target);
};

// A package import: keeps its statement, or merges the names of an `import type { … }`.
const gatherExternal = (
  state: Gathering,
  statement: string,
  specifier: string
) => {
  const named = /^import type \{([^}]*)\}/.exec(statement);

  if (named === null) {
    state.external.add(statement.trim());

    return;
  }

  const names = named[1]
    .split(',')
    .map(name => name.trim())
    .filter(Boolean);

  state.types.set(
    specifier,
    new Set([...(state.types.get(specifier) ?? []), ...names])
  );
};

// Only a control's own value is on `window.KinScape`, so no other value is exported.
const bodyOf = (
  state: Gathering,
  file: string,
  text: string,
  own: string[] = []
): string => {
  for (const match of text.matchAll(IMPORT)) {
    const specifier = match[1];

    if (
      specifier.startsWith('.') ||
      specifier.startsWith('@ks/') ||
      specifier.startsWith('#ks/')
    ) {
      gatherLocal(state, file, specifier);
    } else {
      gatherExternal(state, match[0], specifier);
    }
  }

  return text
    .replace(IMPORT, '')
    .replace(/^export \{\};\n?/m, '')
    .replace(
      /^export ((?:declare )?(?:const|function|class|enum|type|interface) ([\w$]+))/gm,
      (all, rest: string, name: string) =>
        own.includes(name) || /^(type|interface) /.test(rest) ? all : rest
    )
    .trim();
};

// The body of each control's file. A file may hold more than one control; its declarations are
// written once.
const collectBodies = (
  state: Gathering,
  controls: Control[]
): Map<string, string> => {
  const bodies = new Map<string, string>();

  for (const [index, file] of state.controlStems.entries()) {
    const text = state.byStem.get(file);

    if (text === undefined) {
      throw new Error(`No declaration for ${controls[index].path}`);
    }

    if (!bodies.has(file)) {
      bodies.set(
        file,
        bodyOf(
          state,
          file,
          text,
          controls
            .filter((_, other) => state.controlStems[other] === file)
            .map(({ name }) => name)
        )
      );
    }
  }

  return bodies;
};

/**
 * One types file from the declarations TypeScript emitted (keyed by file). It holds the
 * declarations the controls reach, then each control with `<Name>Props` read from it: no
 * control exports its props type.
 */
export const gatherTypes = (
  root: string,
  controls: Control[],
  declarations: Record<string, string>
): string => {
  const state: Gathering = {
    byStem: new Map(
      Object.entries(declarations).map(([file, text]) => [stem(file), text])
    ),
    controlStems: controls.map(({ path }) => stem(resolve(root, path))),
    external: new Set<string>(),
    queue: [],
    root,
    types: new Map<string, Set<string>>(),
  };
  const { controlStems, external, types } = state;
  const bodies = collectBodies(state, controls);
  const shared = new Map<string, string>();

  for (
    let next = state.queue.shift();
    next !== undefined;
    next = state.queue.shift()
  ) {
    if (!shared.has(next)) {
      shared.set(next, bodyOf(state, next, state.byStem.get(next) as string));
    }
  }

  return `${[
    [
      ...external,
      ...[...types].map(
        ([module, names]) =>
          `import type { ${[...names].toSorted().join(', ')} } from '${module}';`
      ),
    ]
      .toSorted()
      .join('\n'),
    ...[...shared.keys()].toSorted().map(file => shared.get(file) as string),
    ...[...new Set(controlStems)].map(file =>
      [
        bodies.get(file),
        ...controls
          .filter((_, index) => controlStems[index] === file)
          .map(
            ({ name }) =>
              `export type ${name}Props = Parameters<typeof ${name}>[0];`
          ),
      ].join('\n')
    ),
    // Turns off a declaration file's export of everything, so unexported values stay private.
    'export {};',
  ].join('\n\n')}\n`;
};
