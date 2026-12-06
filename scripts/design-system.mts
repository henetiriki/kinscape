import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import ts from 'typescript';
import { build } from 'vite';

import type { Control, Docs, DtcgTree } from '#ks/lib/design/types.ts';

import {
  BUNDLE_CSS,
  BUNDLE_JS,
  bundleEntry,
  bundleHeader,
  checkScript,
  checkStyle,
  checkTypes,
  CONTROLS,
  fontNames,
  gatherTypes,
  JSX_SHIM,
  NAMESPACE,
} from '#ks/lib/design/bundle.mts';
import {
  checkPreview,
  checkReadme,
  controlReadme,
  designBullets,
  firstSentence,
  GALLERY,
  galleryHtml,
  OUTPUT,
  previewHtml,
  VENDOR,
} from '#ks/lib/design/cards.mts';
import { CARDS } from '#ks/lib/design/states.mts';
import {
  DESIGN_FILES,
  designSections,
  fontFiles,
  readme,
  systemCss,
  systemFonts,
  systemIndex,
  systemTokens,
  unicodeRange,
} from '#ks/lib/design/system.mts';

// Vite resolves the entry against the root, so the entry's id is a path that never exists.
const ENTRY = 'ks-controls.virtual.js';
const SHIM = '\0ks-jsx-runtime';

// Vite doesn't re-export Rolldown's types, and `rolldown` isn't a declared dependency.
type Built = Exclude<
  Awaited<ReturnType<typeof build>>,
  { close: unknown } | unknown[]
>;

type Controls = {
  css: string;
  docs: Record<string, Docs>;
  js: string;
  types: string;
};
type Output = Built['output'][number];

/** The program of the controls, as the app's `tsconfig.json` sets it up. */
const compile = (root: string): ts.Program => {
  const config = ts.readConfigFile(
    join(root, 'tsconfig.json'),
    ts.sys.readFile
  );
  const { options } = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    root
  );

  return ts.createProgram(
    CONTROLS.map(({ path }) => join(root, path)),
    {
      ...options,
      declaration: true,
      emitDeclarationOnly: true,
      incremental: false,
      noEmit: false,
    }
  );
};

/** The `.d.ts` text TypeScript emits for the controls and what they import, keyed by file. */
const declarations = (program: ts.Program): Record<string, string> => {
  const emitted: Record<string, string> = {};

  program.emit(
    undefined,
    (file, text) => {
      emitted[file] = text;
    },
    undefined,
    true
  );

  return emitted;
};

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

// The names of the required props of each form of a union of props.
const formsOf = (
  checker: ts.TypeChecker,
  parameterType: ts.Type,
  isOwn: (prop: ts.Symbol) => boolean
): string[][] =>
  parameterType.isUnion()
    ? parameterType.types.map(member =>
        checker
          .getPropertiesOfType(member)
          .filter(
            prop => isOwn(prop) && !(prop.flags & ts.SymbolFlags.Optional)
          )
          .map(prop => prop.name)
          .toSorted()
      )
    : [];

const typeText = (
  checker: ts.TypeChecker,
  file: ts.SourceFile,
  prop: ts.Symbol
): string => {
  const type = checker.getTypeOfSymbolAtLocation(prop, file);
  const members = type.isUnion()
    ? type.types.filter(member => !(member.flags & ts.TypeFlags.Undefined))
    : [type];

  return members.every(member => member.isLiteral())
    ? members.map(member => checker.typeToString(member)).join(' | ')
    : checker
        .typeToString(type, file, ts.TypeFormatFlags.NoTruncation)
        .replace(/ \| undefined$/, '');
};

/** The props parameter of a control. A control with no props has no card props table, so it fails by name. */
export const propsParameter = (
  signature: ts.Signature,
  name: string
): ts.Symbol => {
  const [parameter] = signature.getParameters();

  if (!parameter) {
    throw new Error(`${name} takes no props: its card needs a props table`);
  }

  return parameter;
};

/**
 * A control's JSDoc summary and the props its source declares. Props it takes from its HTML
 * element (declared under `node_modules`) are left out, and `rest` says there were some.
 */
const describeControl = (
  program: ts.Program,
  root: string,
  { name, path }: Control
): Docs => {
  const checker = program.getTypeChecker();
  const file = program.getSourceFile(join(root, path))!;
  const symbol = checker
    .getExportsOfModule(checker.getSymbolAtLocation(file)!)
    .find(each => each.name === name)!;
  const [signature] = checker
    .getTypeOfSymbolAtLocation(symbol, file)
    .getCallSignatures();
  const parameter = propsParameter(signature, name);
  const parameterType = checker.getTypeOfSymbolAtLocation(parameter, file);
  const all = checker.getPropertiesOfType(parameterType);
  const isOwn = (prop: ts.Symbol): boolean =>
    prop.declarations!.some(
      declaration =>
        !declaration.getSourceFile().fileName.includes('/node_modules/')
    );
  const own = all.filter(isOwn);

  return {
    forms: formsOf(checker, parameterType, isOwn),
    props: own
      .map(prop => ({
        doc: oneLine(
          ts.displayPartsToString(prop.getDocumentationComment(checker))
        ),
        name: prop.name,
        optional: Boolean(prop.flags & ts.SymbolFlags.Optional),
        type: typeText(checker, file, prop),
      }))
      .toSorted((a, b) => a.name.localeCompare(b.name)),
    rest: own.length < all.length,
    summary: firstSentence(
      ts.displayPartsToString(symbol.getDocumentationComment(checker))
    ),
  };
};

/**
 * Builds the shared controls from their own source: one IIFE that reads the page's `React`
 * and sets `KinScape`, its CSS, and one types file. Nothing is written to disk.
 */
const buildControls = async (root: string): Promise<Controls> => {
  const base = resolve(root);
  const entry = join(base, ENTRY);
  const built = await build({
    build: {
      cssCodeSplit: false,
      lib: { entry: ENTRY, formats: ['iife'], name: NAMESPACE },
      minify: true,
      rolldownOptions: {
        external: ['react', 'react-dom'],
        output: { globals: { react: 'React', 'react-dom': 'ReactDOM' } },
      },
      write: false,
    },
    configFile: false,
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
    mode: 'production',
    oxc: { jsx: { development: false, runtime: 'automatic' } },
    plugins: [
      {
        // Before Vite's own resolver, which would bundle the app's React 19 runtime.
        enforce: 'pre',
        load: id => {
          if (id === entry) return bundleEntry(base);

          return id === SHIM ? JSX_SHIM : null;
        },
        name: 'ks-controls',
        resolveId: id => {
          if (id === entry) return entry;

          return id === 'react/jsx-runtime' ? SHIM : null;
        },
      },
    ],
    publicDir: false,
    resolve: { alias: { '@ks': base } },
    root: base,
  });
  // A library build returns one output per format.
  const [{ output }] = [built].flat() as Built[];
  const code = output.find(file => file.type === 'chunk') as Extract<
    Output,
    { type: 'chunk' }
  >;
  const css = output.find(file => file.fileName.endsWith('.css')) as Extract<
    Output,
    { type: 'asset' }
  >;

  const program = compile(base);

  return {
    css: String(css.source),
    docs: Object.fromEntries(
      CONTROLS.map(control => [
        control.name,
        describeControl(program, base, control),
      ])
    ),
    js: code.code,
    types: gatherTypes(base, CONTROLS, declarations(program)),
  };
};

const LOGO = /(["'`])\/icon0\.svg\1/g;

/**
 * `code` with each `"/icon0.svg"` (the `Wordmark` logo) as a data URL: a canvas page does not
 * serve that path. Throws if the path is gone, so the swap cannot pass unnoticed.
 */
export const logoInline = (code: string, svg: Buffer): string => {
  const inlined = code.replace(
    LOGO,
    `"data:image/svg+xml;base64,${svg.toString('base64')}"`
  );

  if (inlined === code) {
    throw new Error('bundle.js has no "/icon0.svg" to inline');
  }

  return inlined;
};

const git = (root: string, args: string[]): string =>
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
  execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** The `unicode-range` the package's own stylesheets give the font file `file`. */
const rangeOf = (packageDir: string, file: string): string | undefined =>
  readdirSync(packageDir)
    .filter(name => name.endsWith('.css'))
    .toSorted()
    .map(name =>
      unicodeRange(readFileSync(join(packageDir, name), 'utf8'), file)
    )
    .find(range => range !== undefined);

/**
 * Writes `gallery/` in `out`: one page for each card, from its preview by name, and the React files
 * that the pages load. Returns the files written, relative to `out`.
 */
const writeGallery = (
  root: string,
  out: string,
  previews: Record<string, string>
): string[] => {
  const put = (path: string, write: (target: string) => void): string => {
    const target = join(out, GALLERY, path);

    mkdirSync(dirname(target), { recursive: true });
    write(target);

    return join(GALLERY, path);
  };

  return [
    ...Object.entries(previews).map(([name, preview]) =>
      put(`${name}.html`, target => writeFileSync(target, galleryHtml(preview)))
    ),
    ...VENDOR.map(({ file, pkg }) =>
      put(`vendor/${file}`, target =>
        copyFileSync(join(root, 'node_modules', pkg, 'umd', file), target)
      )
    ),
  ];
};

type Writer = {
  copy: (path: string, source: string) => void;
  text: (path: string, content: string) => void;
};

// Writes under `out/project`, and records each path in `written`, in the order written.
const projectWriter = (
  root: string,
  out: string,
  written: string[]
): Writer => {
  const put = (path: string, write: (target: string) => void) => {
    const target = join(out, 'project', path);

    mkdirSync(dirname(target), { recursive: true });
    write(target);
    written.push(join('project', path));
  };

  return {
    copy: (path, source) =>
      put(path, target => copyFileSync(join(root, source), target)),
    text: (path, content) =>
      put(path, target => writeFileSync(target, content)),
  };
};

// The unicode range of each font file, keyed by its file name.
const fontRanges = (
  root: string,
  files: ReturnType<typeof fontFiles>,
  fonts: ReturnType<typeof systemFonts>
): Record<string, string> =>
  Object.fromEntries(
    files.map(({ path }, index) => {
      const source = resolve(root, 'app', path);

      return [
        fonts[index].file,
        rangeOf(dirname(dirname(source)), basename(source)),
      ];
    })
  ) as Record<string, string>;

// The bundle, the tokens and the README of `project/`.
const writeBundleFiles = (
  { text }: Writer,
  {
    at,
    controls,
    design,
    ranges,
    script,
    sha,
    styles,
    system,
  }: {
    at: string;
    controls: Controls;
    design: ReturnType<typeof designSections>;
    ranges: Record<string, string>;
    script: string;
    sha: string;
    styles: string;
    system: ReturnType<typeof systemTokens>;
  }
): void => {
  text(`components/${BUNDLE_JS}`, script);
  text(`components/${BUNDLE_CSS}`, styles);
  text('components/index.d.ts', controls.types);
  text('design-system.json', json(systemIndex(sha, at)));
  text('tokens.json', json(system));
  text('tokens.css', systemCss(system, ranges));
  text('README.md', readme(design));
};

// The README and preview of each card; returns the previews for the gallery.
const writeCards = (
  { text }: Writer,
  controls: Controls,
  design: ReturnType<typeof designSections>
): Record<string, string> => {
  const previews: Record<string, string> = {};

  for (const card of CARDS) {
    const page = previewHtml(card);
    const summary = controlReadme(
      card.name,
      controls.docs[card.name],
      designBullets(design, card.design)
    );

    checkReadme(card.name, summary);
    checkPreview(card.name, page);
    text(`components/${card.name}/README.md`, summary);
    text(`components/${card.name}/preview.html`, page);
    previews[card.name] = page;
  }

  return previews;
};

// The cover, the fonts, the logo and the icons.
const writeCopies = (
  { copy, text }: Writer,
  root: string,
  files: ReturnType<typeof fontFiles>
): void => {
  text(
    'components/Cover/preview.html',
    readFileSync(join(root, 'lib/design/cover.html'), 'utf8')
  );

  for (const { path } of files) {
    copy(`fonts/${basename(path)}`, join('app', path));
  }

  copy('assets/Logos/icon0.svg', 'app/icon0.svg');

  for (const name of readdirSync(join(root, 'design/source')).toSorted()) {
    if (/^kse-.+\.svg$/.test(name)) {
      copy(`assets/Icons/${name}`, join('design/source', name));
    }
  }
};

/**
 * Empties `out` and writes the design system's `project/` there: the index, tokens, fonts,
 * icons, README, cover and the shared controls' bundle. It also writes `gallery/`: one page for
 * each card, which a browser opens from disk, and the React files they load. Returns the files
 * written, relative to `out`. Two runs on one commit write the same bytes: the timestamps are
 * HEAD's commit time.
 */

export const run = async (root: string, out: string): Promise<string[]> => {
  const raw = JSON.parse(
    readFileSync(join(root, 'design/kinscape.tokens.json'), 'utf8')
  ) as DtcgTree;
  const files = fontFiles(readFileSync(join(root, 'app/layout.tsx'), 'utf8'));
  const fonts = systemFonts(files, raw);
  const system = systemTokens(raw, fonts);
  const sha = git(root, ['rev-parse', 'HEAD']).slice(0, 7);
  const at = new Date(
    Number(git(root, ['log', '-1', '--format=%ct'])) * 1000
  ).toISOString();
  const design = designSections(
    DESIGN_FILES.map(file => readFileSync(join(root, file), 'utf8'))
  );
  const written: string[] = [];
  const writer = projectWriter(root, out, written);
  const ranges = fontRanges(root, files, fonts);
  const controls = await buildControls(root);
  const script = `${bundleHeader(CONTROLS.map(({ name }) => name))}\n${logoInline(controls.js, readFileSync(join(root, 'app/icon0.svg')))}`;
  const styles = `${readFileSync(join(root, 'app/tokens.css'), 'utf8')}\n${fontNames({ font: system.type.families })}\n${controls.css}`;

  checkScript(script);
  checkStyle(styles);
  checkTypes(controls.types);
  rmSync(out, { force: true, recursive: true });
  writeBundleFiles(writer, {
    at,
    controls,
    design,
    ranges,
    script,
    sha,
    styles,
    system,
  });

  const previews = writeCards(writer, controls, design);

  writeCopies(writer, root, files);
  written.push(...writeGallery(root, out, previews));

  return written;
};

/* v8 ignore next 5 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  const written = await run(process.cwd(), OUTPUT);

  console.log(
    `Wrote ${written.length} files to ${OUTPUT}/project and ${OUTPUT}/${GALLERY}`
  );
}
