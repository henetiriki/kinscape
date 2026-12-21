import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { outputLine } from '@ks/scripts/github-output.mts';

describe('outputLine', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'github-output-'));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    rmSync(dir, { force: true, recursive: true });
  });

  it('appends the line to the $GITHUB_OUTPUT file', () => {
    const file = join(dir, 'output');

    vi.stubEnv('GITHUB_OUTPUT', file);
    outputLine('go=true');
    outputLine('own=false');

    expect(readFileSync(file, 'utf8')).toBe('go=true\nown=false\n');
  });

  it('prints the line when $GITHUB_OUTPUT is not set', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    vi.stubEnv('GITHUB_OUTPUT', '');
    outputLine('go=true');

    expect(log).toHaveBeenCalledWith('go=true');
  });
});
