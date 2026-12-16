import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { writeSummary } from '@ks/scripts/step-summary.mts';

describe('writeSummary', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'step-summary-'));
  });

  afterEach(() => {
    rmSync(dir, { force: true, recursive: true });
    vi.restoreAllMocks();
  });

  it('appends the Markdown and a newline to $GITHUB_STEP_SUMMARY', () => {
    const summary = join(dir, 'summary.md');

    writeFileSync(summary, 'before\n');
    writeSummary({ GITHUB_STEP_SUMMARY: summary }, '### Title');

    expect(readFileSync(summary, 'utf8')).toBe('before\n### Title\n');
  });

  it.each([
    ['unset', {}],
    ['empty', { GITHUB_STEP_SUMMARY: '' }],
  ])(
    'prints the Markdown to the terminal when $GITHUB_STEP_SUMMARY is %s',
    (_, env) => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

      writeSummary(env, '### Title');

      expect(log).toHaveBeenCalledWith('### Title');
    }
  );
});
