import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { trackedFiles } from '@ks/scripts/tracked-files.mts';

describe('trackedFiles', () => {
  it('lists each tracked file that exists, with no empty path', () => {
    const files = trackedFiles();

    expect(files).toContain('package.json');
    expect(files).not.toContain('');
    expect(files.every(path => existsSync(path))).toBe(true);
  });
});
