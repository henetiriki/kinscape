import { execFileSync } from 'node:child_process';

import { isHandBack } from '#ks/scripts/hand-back.mts';

// A fix review run never edits a hand-back path (.github/agent/fix-review.md). Its app token has no
// `workflows` permission, so a push that changes `.github/workflows/**` fails and the run loses every
// fix. The run calls this script after it stages its fixes and before it commits them: it prints each
// hand-back path that the index changes against <ref>, and exits 1 if there is one. The run undoes
// each path, so no pushed commit holds a hand-back change.
// A resolve conflict run calls it with `--merge <ref>` (.github/agent/resolve-conflict.md). A hand-back
// path that `main` changed comes in with the merge, so the mode compares the index with the merge
// that git makes (`git merge-tree`), and lists a path that is unmerged or that the run edited.
// Usage: node scripts/hand-back-check.mts [--merge] <ref>, with <ref> as origin/<branch>.

type Git = (args: string[]) => string;

// A ref name that cannot read as an option.
const REF = /^\w[\w./-]*$/;

const USAGE = 'Usage: hand-back-check [--merge] <ref>, such as origin/<branch>';

// `--no-renames` lists the old path of a rename too. `-z` keeps an odd file name whole.
const stagedAgainst = (git: Git, ref: string): string[] =>
  git([
    'diff',
    '--name-only',
    '--no-renames',
    '-z',
    '--cached',
    ref,
    '--',
  ]).split('\0');

// The tree of git's own merge of HEAD and <ref>. `merge-tree` exits 1 on a conflict, and still
// prints the tree id on its first line.
const mergeTree = (git: Git, ref: string): string => {
  try {
    return git(['merge-tree', '--write-tree', '--no-messages', 'HEAD', ref]);
  } catch (error) {
    const { status, stdout } = error as { status?: number; stdout?: unknown };

    if (status === 1 && typeof stdout === 'string') {
      return stdout;
    }

    throw error;
  }
};

// The hand-back paths that differ from the merge that git makes: a path that is still unmerged, and a
// path that the run edited. A path that `main` changed and that merged clean equals the tree.
const againstMerge = (git: Git, ref: string): string[] => {
  const [tree] = mergeTree(git, ref).split('\n');
  const staged = stagedAgainst(git, tree);
  const unmerged = git(['diff', '--name-only', '-z', '--diff-filter=U']).split(
    '\0'
  );

  return [...new Set([...staged, ...unmerged])].filter(isHandBack);
};

export const run = (args: string[], git: Git): number => {
  const merge = args[0] === '--merge';
  const [ref] = merge ? args.slice(1) : args;

  if (ref === undefined || !REF.test(ref)) {
    console.error(USAGE);

    return 1;
  }

  const found = merge
    ? againstMerge(git, ref)
    : stagedAgainst(git, ref).filter(isHandBack);

  if (merge) {
    const from = `the merge of HEAD and ${ref}`;

    console.log(
      found.length === 0
        ? `Hand back: no staged hand-back path differs from ${from}.`
        : `Hand back: these hand-back paths differ from ${from}:\n${found.join('\n')}`
    );

    return found.length === 0 ? 0 : 1;
  }

  if (found.length === 0) {
    console.log(`Hand back: no staged hand-back path differs from ${ref}.`);

    return 0;
  }

  console.log(
    `Hand back: these staged hand-back paths differ from ${ref}:\n${found.join('\n')}`
  );

  return 1;
};

/* v8 ignore next 9 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  const exec = (command: string, args: string[]): string =>
    execFileSync(command, args, {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    });

  process.exitCode = run(process.argv.slice(2), args => exec('git', args));
}
