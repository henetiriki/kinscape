import { execFileSync } from 'node:child_process';

import { isHandBack } from '#ks/scripts/hand-back.mts';

// A fix review run never edits a hand-back path (.github/agent/fix-review.md). Its app token has no
// `workflows` permission, so a push that changes `.github/workflows/**` fails and the run loses every
// fix. The run calls this script before the push: it prints each hand-back path that the commits
// since <ref> changed, and exits 1 if there is one.
// Usage: node scripts/hand-back-check.mts <ref>, with <ref> as origin/<branch>.

type Git = (args: string[]) => string;

// A ref name that cannot read as an option.
const REF = /^\w[\w./-]*$/;

export const run = (args: string[], git: Git): number => {
  const [ref] = args;

  if (ref === undefined || !REF.test(ref)) {
    console.error('Usage: hand-back-check <ref>, such as origin/<branch>');

    return 1;
  }

  // `--no-renames` lists the old path of a rename too. `-z` keeps an odd file name whole.
  const found = git([
    'diff',
    '--name-only',
    '--no-renames',
    '-z',
    ref,
    'HEAD',
    '--',
  ])
    .split('\0')
    .filter(isHandBack);

  if (found.length === 0) {
    console.log(`Hand back: no hand-back path changed since ${ref}.`);

    return 0;
  }

  console.log(
    `Hand back: these hand-back paths changed since ${ref}:\n${found.join('\n')}`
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
