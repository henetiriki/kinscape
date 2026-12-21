import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { diskFiles } from '@ks/scripts/plan-new.mts';

describe('diskFiles', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'plan-new-'));
  });

  afterEach(() => {
    rmSync(dir, { force: true, recursive: true });
  });

  it('writes a file, reads it back and lists it', () => {
    const path = join(dir, 'plan.md');

    diskFiles.write(path, 'Status: draft');

    expect(diskFiles.read(path)).toBe('Status: draft');
    expect(diskFiles.list(dir)).toEqual(['plan.md']);
  });

  it('lists no file for a directory that does not exist', () => {
    expect(diskFiles.list(join(dir, 'missing'))).toEqual([]);
  });
});
