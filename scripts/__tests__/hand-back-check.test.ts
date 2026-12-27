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

  describe('--merge', () => {
    const TREE = 'a1b2c3d4';
    const MERGE = [
      'merge-tree',
      '--write-tree',
      '--no-messages',
      'HEAD',
      'origin/main',
    ];
    const DIFF = [
      'diff',
      '--name-only',
      '--no-renames',
      '-z',
      '--cached',
      TREE,
      '--',
    ];
    const UNMERGED = ['diff', '--name-only', '-z', '--diff-filter=U'];

    // A fake git: each call looks up its output by its arguments.
    const fake =
      (outputs: Map<string, string>, conflict = false) =>
      (args: string[]): string => {
        const key = args.join(' ');

        if (key === MERGE.join(' ') && conflict) {
          throw Object.assign(new Error('exit 1'), {
            status: 1,
            stdout: `${TREE}\nREADME.md\n`,
          });
        }

        return outputs.get(key) ?? (key === MERGE.join(' ') ? `${TREE}\n` : '');
      };

    it('passes when the index equals the merge that git makes', () => {
      const git = vi.fn(fake(new Map()));

      expect(run(['--merge', 'origin/main'], git)).toBe(0);
      expect(git).toHaveBeenNthCalledWith(1, MERGE);
      expect(git).toHaveBeenNthCalledWith(2, DIFF);
      expect(git).toHaveBeenNthCalledWith(3, UNMERGED);
      expect(console.log).toHaveBeenCalledExactlyOnceWith(
        'Hand back: no staged hand-back path differs from the merge of HEAD and origin/main.'
      );
    });

    it('reads the tree from a merge that exits 1 on a conflict', () => {
      const git = vi.fn(
        fake(new Map([[DIFF.join(' '), '.github/agent/a.md\0']]), true)
      );

      expect(run(['--merge', 'origin/main'], git)).toBe(1);
      expect(git).toHaveBeenNthCalledWith(2, DIFF);
    });

    it('fails for an unmerged hand-back path and for an edited one, each once', () => {
      const git = fake(
        new Map([
          [DIFF.join(' '), '.github/agent/a.md\0app/page.tsx\0'],
          [
            UNMERGED.join(' '),
            '.github/agent/a.md\0.claude/rules/topics/b.md\0',
          ],
        ])
      );

      expect(run(['--merge', 'origin/main'], git)).toBe(1);
      expect(console.log).toHaveBeenCalledExactlyOnceWith(
        'Hand back: these staged hand-back paths differ from the merge of HEAD and origin/main:\n.github/agent/a.md\n.claude/rules/topics/b.md'
      );
    });

    it('rethrows a git failure that is not a conflict', () => {
      const git = (): string => {
        throw Object.assign(new Error('bad'), { status: 128 });
      };

      expect(() => run(['--merge', 'origin/main'], git)).toThrow('bad');
    });

    it.each([
      ['no ref', ['--merge']],
      ['a ref that reads as an option', ['--merge', '--output=x']],
    ])('prints the usage for %s', (_name, args) => {
      const git = vi.fn(() => '');

      expect(run(args, git)).toBe(1);
      expect(git).not.toHaveBeenCalled();
    });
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
      'Usage: hand-back-check [--merge] <ref>, such as origin/<branch>',
    ]);
    expect(git).not.toHaveBeenCalled();
  });
});
