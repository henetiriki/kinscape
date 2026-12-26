import { describe, expect, it, vi } from 'vitest';

import { muteConsole } from '@ks/scripts/__tests__/console';
import { run } from '@ks/scripts/hand-back-check.mts';

const REF = 'origin/chore/C1685-fix-review-hand-back';

const errors: string[] = [];

muteConsole(errors);

describe('hand-back-check', () => {
  it('asks git for the paths that the index changes against the ref', () => {
    const git = vi.fn(() => '');

    run([REF], git);

    expect(git).toHaveBeenCalledExactlyOnceWith([
      'diff',
      '--name-only',
      '--no-renames',
      '-z',
      '--cached',
      REF,
      '--',
    ]);
  });

  it.each([
    ['an empty diff', ''],
    ['paths that need no local session', 'app/page.tsx\0plans/C1-x.md\0'],
  ])('passes for %s', (_name, diff) => {
    expect(run([REF], () => diff)).toBe(0);
    expect(console.log).toHaveBeenCalledExactlyOnceWith(
      `Hand back: no staged hand-back path differs from ${REF}.`
    );
  });

  it('fails and names each hand-back path, a rename included', () => {
    // `--no-renames` lists the old path and the new path of a rename.
    const diff =
      '.github/workflows/a.yml\0app/page.tsx\0.github/agent/old.md\0.github/agent/new.md\0';

    expect(run([REF], () => diff)).toBe(1);
    expect(console.log).toHaveBeenCalledExactlyOnceWith(
      `Hand back: these staged hand-back paths differ from ${REF}:\n.github/workflows/a.yml\n.github/agent/old.md\n.github/agent/new.md`
    );
  });

  it.each([
    ['no ref', []],
    ['an empty ref', ['']],
    ['a ref that reads as an option', ['--output=x']],
    ['a ref with a space', ['origin/a b']],
  ])('prints the usage and runs no git command for %s', (_name, args) => {
    const git = vi.fn(() => '');

    expect(run(args, git)).toBe(1);
    expect(errors).toEqual([
      'Usage: hand-back-check <ref>, such as origin/<branch>',
    ]);
    expect(git).not.toHaveBeenCalled();
  });
});
