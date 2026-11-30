import { readFileSync } from 'node:fs';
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
