import type { Changed } from '#ks/scripts/types.ts';

import { execText, localGh } from '#ks/scripts/gh-fetch.mts';
import { ghList } from '#ks/scripts/gh-list.mts';
import { counts, NUMBER } from '#ks/scripts/pr-checks.mts';

// Prints the lines of a PR as the Size check counts them, and the test share, for a Spec Estimate
// (plans/chores/C1293). It uses the fetch adapter, for a sandboxed local session.
// Usage: npm run spec:size:local -- <PR number>, with GH_TOKEN set.

type Deps = {
  exec: Parameters<typeof localGh>[2];
  git: (args: string[]) => string;
};

const format = (n: number): string => n.toLocaleString('en-US');

export const run = (
  args: string[],
  env: Record<string, string | undefined>,
  deps: Deps
): number => {
  const [pr] = args;

  if (!NUMBER.test(pr ?? '')) {
    console.error(
      'Usage: npm run spec:size:local -- <PR number>, with GH_TOKEN set'
    );

    return 1;
  }

  const local = localGh(env, deps.git, deps.exec);

  if (typeof local === 'string') {
    console.error(local);

    return 1;
  }

  try {
    const { counted, tests } = counts(
      ghList<Changed>(local.gh, `repos/{owner}/{repo}/pulls/${pr}/files`)
    );

    console.log(
      `${format(counted)} counted lines, ${format(tests)} test lines, test share ${Math.round((100 * tests) / counted)}%`
    );

    return 0;
  } catch (error) {
    console.error((error as Error).message);

    return 1;
  }
};

/* v8 ignore next 8 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(process.argv.slice(2), process.env, {
    exec: execText,
    git: args => execText('git', args),
  });
}
