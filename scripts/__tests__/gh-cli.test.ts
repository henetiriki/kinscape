import { describe, expect, it, vi } from 'vitest';

import { ghCli } from '@ks/scripts/gh-cli.mts';

const { execFileSync } = vi.hoisted(() => ({
  execFileSync: vi.fn<(...call: unknown[]) => string>(() => 'output'),
}));

vi.mock('node:child_process', () => ({ execFileSync }));

describe('ghCli', () => {
  it('runs gh with the arguments and the input, and returns what it prints', () => {
    expect(ghCli(['api', 'user'], 'body')).toBe('output');
    expect(execFileSync).toHaveBeenCalledWith('gh', ['api', 'user'], {
      encoding: 'utf8',
      input: 'body',
      maxBuffer: 16 * 1024 * 1024,
    });
  });
});
