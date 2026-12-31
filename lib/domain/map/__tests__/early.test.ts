import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { EARLY_FILES } from '@ks/lib/domain/map/early.mts';

// NFR-02
describe('EARLY_FILES', () => {
  it('names the boundary file and the first glyph file of the label font', () => {
    expect(EARLY_FILES).toEqual([
      '/map/polities.geojson',
      '/glyphs/Public Sans SemiBold/0-255.pbf',
    ]);
  });

  it('names a glyph file that the app serves', () => {
    expect(existsSync(`public${EARLY_FILES[1]}`)).toBe(true);
  });
});
