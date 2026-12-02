import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import type * as samples from '#ks/lib/design/samples.mts';
import type * as sizes from '#ks/lib/design/sizes.mts';
import type { BoardStyle } from '#ks/lib/design/types.ts';

import {
  boardStyles,
  defineBuilder,
  defineRootHelpers,
  defineStyleHelpers,
  defineTemplateFillers,
  defineTemplateHelpers,
  defineTemplateWalk,
  defineValueHelpers,
  designSystem,
  fillTemplate,
  inlinePseudoStyles,
  inlineStyles,
  mountImports,
  pageHtml,
  prepare,
  recordBoardStyles,
  snapshotProblems,
  tokenColours,
} from '#ks/scripts/design-export.mts';

// DS.8: a board that uses the design system exports as rendered HTML with every value written out.

const root = process.cwd();
// The Playwright config loads the samples' imports as CommonJS, so an `import` of the samples here fails.
const { CONTESTED_COUNT, CONTESTED_YEARS, EPOCHS, MAP_DATE, TODAY } =
  createRequire(import.meta.url)(
    '#ks/lib/design/samples.mts'
  ) as typeof samples;
const { boardSizeProblems } = createRequire(import.meta.url)(
  '#ks/lib/design/sizes.mts'
) as typeof sizes;
const url = (path: string) => pathToFileURL(join(root, path)).href;

/** A canvas board: `body` is its template and `vals` is what its script returns. */
const board = (body: string, vals: string): string => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Test board</title>
<script src="./support.js"></script>
<link rel="stylesheet" href="ds/kinscape/tokens.css">
<link rel="stylesheet" href="ds/kinscape/components/bundle.css">
<script src="ds/kinscape/components/bundle.js"></script>
</head><body><x-dc>
${body}</x-dc>
<script type="text/x-dc" data-dc-script>class Component extends DCLogic { renderVals() { return ${vals}; } }</script>
</body></html>`;

const BOARD = board(
  `<div style="padding: var(--space-inset-m); background: var(--surface); width: calc(var(--space-inset-m) * 10)">
  <h2 class="h2" style="margin: 0">Add a pin</h2>
  <x-import component-from-global-scope="KinScape.TextField" label="Person" default-value="Example Person"></x-import>
  <x-import component-from-global-scope="KinScape.Button" variant="primary" style="flex: 1">Save pin</x-import>
  <x-import component-from-global-scope="KinScape.Alert" tone="warning" title="Heads up">Careful.</x-import>
  <x-import component-from-global-scope="KinScape.Banner" icon="cloudOff" action="Retry">You are offline.</x-import>
  <x-import component-from-global-scope="KinScape.Segmented" label="View" name="view" value="map" options="{{ segments }}"></x-import>
</div>`,
  "{ segments: [{ label: 'Map', value: 'map' }, { label: 'List', value: 'list', state: 'hover' }] }"
);

const tokens = tokenColours(
  readFileSync(join(root, 'design/kinscape.tokens.json'), 'utf8')
);

/** The snapshot of a board, made by the steps of the exporter, and the styles that the board writes. */
const exportWithStyles = async (
  page: Page,
  board: string
): Promise<{ html: string; styles: BoardStyle[] }> => {
  const dir = mkdtempSync(join(tmpdir(), 'design-export-e2e-'));

  try {
    const file = join(dir, 'board.html');

    writeFileSync(
      file,
      prepare(board, '/_blob/icon', {
        fonts: url('design/source/fonts.css'),
        helpers: url('design/canvas/project/board-helpers.js'),
        icon: url('app/icon0.svg'),
        system: designSystem(root),
      })
    );
    await page.goto(pathToFileURL(file).href);
    await page.evaluate(defineTemplateHelpers);
    await page.evaluate(defineTemplateFillers);
    await page.evaluate(defineTemplateWalk);
    await page.evaluate(recordBoardStyles);
    await page.evaluate(fillTemplate, { props: {}, state: {} });

    const styles = await page.evaluate(boardStyles);

    await page.evaluate(defineBuilder);
    await page.evaluate(mountImports);
    await page.evaluate(defineStyleHelpers);
    await page.evaluate(defineRootHelpers);
    await page.evaluate(inlinePseudoStyles, [...tokens]);
    await page.evaluate(inlineStyles, [...tokens]);
    await page.evaluate(defineValueHelpers);

    return { html: await page.evaluate(pageHtml), styles };
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

const exportBoard = async (page: Page, board: string): Promise<string> =>
  (await exportWithStyles(page, board)).html;

test('exports a board that uses <x-import> and var() as rendered HTML with written-out values', async ({
  page,
}) => {
  const snapshot = await exportBoard(page, BOARD);

  expect(snapshotProblems(snapshot, tokens)).toEqual([]);
  expect(snapshot).toContain('<input');
  expect(snapshot).toContain('Example Person');
  expect(snapshot).toMatch(/<div style="flex: 1[^"]*"><button/);
  expect(snapshot).toContain('Save pin');
  expect(snapshot).toContain('Careful.');
  // Banner and a hovered Segmented item use the white-45 and white-60 tokens, which
  // Chromium computes as rgba(); color-mix() would have left color(srgb …).
  expect(snapshot).toContain('You are offline.');
  expect(snapshot).toContain('rgba(255, 255, 255, 0.45)');
  expect(snapshot).toContain('rgba(255, 255, 255, 0.6)');
  expect(snapshot).toContain('width: 160px');
  // A text style the board takes from tokens.css by class, which has no link left in the snapshot.
  expect(snapshot).toMatch(/<h2 class="h2" style="[^"]*line-height: 32px/);
});

// A `--type-*` name comes from the bundle only, which the export removes before it reads each var().
test('exports a board with var(--type-body-size) as the token value', async ({
  page,
}) => {
  const snapshot = await exportBoard(
    page,
    board(
      '<p style="font-size: var(--type-body-size)">Body</p><x-import component-from-global-scope="KinScape.Button" variant="primary">Save</x-import>',
      '{}'
    )
  );

  expect(snapshotProblems(snapshot, tokens)).toEqual([]);
  expect(snapshot).toContain('font-size: 1rem');
  expect(snapshot).not.toContain('data-root');
});

// BND-04: the contested hatch is an rgba() colour, so a board can mount the DateDock and the Legend.
test('exports a board that mounts the DateDock with contested claims and epochs', async ({
  page,
}) => {
  const snapshot = await exportBoard(
    page,
    board(
      '<x-import component-from-global-scope="KinScape.DateDock" day="{{ day }}" last-day="{{ lastDay }}" epochs="{{ epochs }}" contested-count="{{ contestedCount }}" contested-years="{{ contestedYears }}"></x-import>',
      JSON.stringify({
        contestedCount: CONTESTED_COUNT,
        contestedYears: CONTESTED_YEARS,
        day: MAP_DATE,
        epochs: EPOCHS,
        lastDay: TODAY,
      })
    )
  );

  expect(snapshotProblems(snapshot, tokens)).toEqual([]);
  expect(snapshot).toContain('2 contested claims on this date');
  expect(snapshot).toContain('rgba(139, 74, 28, 0.34)');
  // The slider thumb is a pseudo-element: its rule stays as CSS, with the brand colour written out.
  expect(snapshot).toMatch(
    /\[data-pseudo="\d+"\]::-webkit-slider-thumb\{[^}]*background-color: rgb\(38, 79, 41\);[^}]*height: 28px;/
  );
});

// The tick is an inline <svg>: a CSS mask has no snapshot form.
test('exports a board that mounts a checked Checkbox with its tick', async ({
  page,
}) => {
  const snapshot = await exportBoard(
    page,
    board(
      '<x-import component-from-global-scope="KinScape.Checkbox" aria-label="Deceased" default-checked="true"></x-import>',
      '{}'
    )
  );

  expect(snapshotProblems(snapshot, tokens)).toEqual([]);
  expect(snapshot).toMatch(/<input[^>]*type="checkbox"[^>]*>\s*<svg/);
});

test('exports a board that mounts the Legend', async ({ page }) => {
  const snapshot = await exportBoard(
    page,
    board(
      '<x-import component-from-global-scope="KinScape.Legend"></x-import>',
      '{}'
    )
  );

  expect(snapshotProblems(snapshot, tokens)).toEqual([]);
  expect(snapshot).toContain('Contested claim');
  expect(snapshot).toContain('rgba(139, 74, 28, 0.34)');
});

// SC.15: the exporter reads a size that a board script writes into a style object.
test('reads a literal size that the script of a board writes', async ({
  page,
}) => {
  const { styles } = await exportWithStyles(
    page,
    board(
      '<x-import component-from-global-scope="KinScape.Legend"></x-import>',
      "{ slot: window.React.createElement('div', { style: { gap: '6px' } }) }"
    )
  );

  expect(boardSizeProblems('T.dc.html', styles)).toEqual([
    'T.dc.html: div style="gap: 6px": gap 6px is not a token',
  ]);
});

test('does not read the inline sizes of a component, an SVG attribute or a frame', async ({
  page,
}) => {
  const { styles } = await exportWithStyles(
    page,
    board(
      '<div data-own="frame" style="width: 1440px"><svg width="20" height="20"><path d="M0 0" stroke-width="3.5"></path></svg><x-import component-from-global-scope="KinScape.Legend"></x-import></div>',
      '{}'
    )
  );

  expect(boardSizeProblems('T.dc.html', styles)).toEqual([]);
});
