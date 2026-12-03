import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { run as runChecks } from '@ks/scripts/pr-checks.mts';
import { run } from '@ks/scripts/spec-size-local.mts';

type Row = [string, number, number];

// The file list of PR #1285, from `gh api`: filename, additions, deletions.
const PR_1285: Row[] = [
  ['app/globals.css', 1, 1],
  ['design/topics/tokens.md', 7, 5],
  ['docs/architecture.md', 4, 4],
  ['lib/design/__tests__/dtcg-fixtures.ts', 0, 6],
  ['lib/design/__tests__/literals.test.ts', 19, 141],
  ['lib/design/__tests__/local.test.ts', 16, 0],
  ['lib/design/__tests__/sizes.test.ts', 193, 27],
  ['lib/design/__tests__/spacing.test.ts', 16, 2],
  ['lib/design/__tests__/typed.test.ts', 35, 3],
  ['lib/design/css.mts', 6, 0],
  ['lib/design/groups.mts', 87, 8],
  ['lib/design/literals.mts', 13, 30],
  ['lib/design/local.mts', 7, 8],
  ['lib/design/reasons.mts', 4, 1],
  ['lib/design/sizes.mts', 100, 99],
  ['lib/design/spacing.mts', 3, 7],
  ['lib/design/style-dictionary.mts', 2, 8],
  ['lib/design/ts-literals.mts', 2, 2],
  ['lib/design/typed.mts', 31, 12],
  ['lib/design/types.ts', 8, 3],
  ['plans/SC.16.1-one-reader-each.md', 112, 0],
  ['scripts/__tests__/design-export.test.ts', 233, 1],
  ['scripts/design-export.mts', 153, 28],
];

const lines = (rows: Row[]): string =>
  rows
    .map(([filename, additions, deletions]) =>
      JSON.stringify({ additions, deletions, filename, status: 'modified' })
    )
    .join('\n');

const git = () => 'https://github.com/example/repo.git\n';
const token = { GH_TOKEN: 'secret' };

// A fake `exec` that answers the `ghList` call of the `localGh` child process.
const exec = (rows: Row[]) =>
  vi.fn((_command: string, args: string[]) => {
    expect(args).toContain('repos/{owner}/{repo}/pulls/1285/files');

    return lines(rows);
  });

describe('spec-size-local', () => {
  const log = vi.spyOn(console, 'log');
  const error = vi.spyOn(console, 'error');

  beforeEach(() => {
    log.mockImplementation(() => undefined);
    error.mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('prints the usage line for no argument and for a bad argument', () => {
    for (const args of [[], ['12a']]) {
      expect(run(args, token, { exec: exec([]), git })).toBe(1);
    }

    expect(error).toHaveBeenCalledTimes(2);
    expect(error).toHaveBeenCalledWith(
      'Usage: npm run spec:size:local -- <PR number>, with GH_TOKEN set'
    );
  });

  it('prints the usage line before it checks the token', () => {
    expect(run(['x'], { GH_TOKEN: '' }, { exec: exec([]), git })).toBe(1);
    expect(error.mock.calls[0][0]).toContain('Usage');
  });

  it('names GH_TOKEN when the token is empty', () => {
    expect(run(['1285'], { GH_TOKEN: '' }, { exec: exec([]), git })).toBe(1);
    expect(error.mock.calls[0][0]).toContain('GH_TOKEN');
  });

  it('prints the counts of PR 1285', () => {
    expect(run(['1285'], token, { exec: exec(PR_1285), git })).toBe(0);
    expect(log).toHaveBeenCalledWith(
      '1,336 counted lines, 692 test lines, test share 52%'
    );
  });

  it('prints the message of a failed read', () => {
    const failing = vi.fn(() => {
      throw new Error('gh: Not Found (HTTP 404)');
    });

    expect(run(['1285'], token, { exec: failing, git })).toBe(1);
    expect(error).toHaveBeenCalledWith('gh: Not Found (HTTP 404)');
  });

  it('counts as the Size check counts', () => {
    const rows: Row[] = [
      ['lib/a.mts', 600, 300],
      ['lib/b.mts', 0, 0],
      ['lib/__tests__/a.test.ts', 100, 0],
      ['lib/c.mts', 0, 0],
      ['plans/x.md', 50, 0],
      ['data/y.json', 70, 0],
    ];
    const rest = (args: string[]): string => {
      if (args[0] === 'pr') {
        return JSON.stringify({
          baseRefOid: 'a',
          body: 'Closes #1',
          headRefName: 'feature',
          headRefOid: 'b',
          labels: [],
        });
      }

      if (args[0] === 'issue') {
        return JSON.stringify({ issueType: { name: 'Chore' }, state: 'OPEN' });
      }

      return lines(rows);
    };

    runChecks(
      ['1285'],
      { GH_REPO: 'example/repo' },
      { append: vi.fn(), gh: rest }
    );

    const size = log.mock.calls
      .map(([text]) => String(text))
      .join('\n')
      .match(/- Size: (\d+) changed lines/);

    log.mockClear();
    run(['1285'], token, { exec: exec(rows), git });

    const counted = String(log.mock.calls[0][0]).match(/^([\d,]+) counted/);

    expect(size?.[1]).toBe('1000');
    expect(counted?.[1].replaceAll(',', '')).toBe(size?.[1]);
  });
});
