import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '../../..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

// NFR-05, NFR-06 (SC.15.4 item 3): a height local value is a token or a calc() of tokens.
describe('the height local values', () => {
  it.each([
    [
      'app/components/overlays/BottomSheet.module.css',
      '--grabber-height: calc(var(--size-handle-height) + 2 * var(--space-inset-xs));',
    ],
    [
      'features/map/components/DateSlider.module.css',
      '--range-height: calc(var(--size-touch) - 2 * var(--space-inset-xs));',
    ],
    [
      'features/map/components/DateSlider.module.css',
      '--mark-height: calc(var(--size-track) + 2 * var(--space-inset-2xs));',
    ],
    [
      'app/components/feedback/LoadingBar.module.css',
      'height: var(--layout-loading-bar);',
    ],
    [
      'app/components/feedback/Toast.module.css',
      'height: var(--size-control-l);',
    ],
  ])('has %s hold %s', (file, text) => {
    expect(read(file)).toContain(text);
  });

  it('has Toast.module.css hold no px height', () => {
    expect(read('app/components/feedback/Toast.module.css')).not.toMatch(
      /(?:^|[\s-])(?:min-|max-)?height: \d+px/m
    );
    expect(read('app/components/feedback/Toast.module.css')).not.toMatch(
      /--(?:shape|toast|banner)-height/
    );
  });

  it.each([
    'features/map/components/DateSlider.module.css',
    'app/components/feedback/ProgressBar.module.css',
  ])('has the track of %s read --size-track, not the sheet handle', file => {
    const css = read(file);

    expect(css).toContain('height: var(--size-track);');
    expect(css).not.toContain('--size-handle-height');
  });

  it.each([
    'app/components/foundation/PageHeader.module.css',
    'features/map/components/SearchBar.module.css',
  ])('has the divider of %s read --size-divider', file => {
    expect(read(file)).toContain('height: var(--size-divider);');
  });
});

// NFR-05 (SC.15.4 item 6): `size.handle-height` is the height of a sheet handle, so its rule or line also sets the width.
// The grabber sum reads it alone, as a custom property.
describe('the sheet handle height', () => {
  const rules = (css: string) => css.match(/[^{}]*\{[^{}]*\}/g) ?? [];
  const alone = (text: string) =>
    text.includes('var(--size-handle-height)') &&
    !text.includes('var(--size-handle)');

  it('is read with --size-handle in each CSS module rule, apart from the grabber sum', () => {
    const files = globSync('{app,features}/**/*.module.css', { cwd: root });

    expect(files.length).toBeGreaterThan(0);
    expect(
      files.filter(file =>
        rules(read(file)).some(
          rule => alone(rule) && !rule.includes('--grabber-height:')
        )
      )
    ).toEqual([]);
  });

  it('is read with --size-handle on each board line', () => {
    const boards = globSync('design/canvas/project/*.dc.html', { cwd: root });

    expect(boards.length).toBeGreaterThan(0);
    expect(boards.filter(file => read(file).split('\n').some(alone))).toEqual(
      []
    );
  });
});
