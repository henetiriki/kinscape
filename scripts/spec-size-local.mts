import type { Changed, Gh } from '#ks/scripts/types.ts';

import { execText, localGh } from '#ks/scripts/gh-fetch.mts';
import { ghList } from '#ks/scripts/gh-list.mts';
import { closedNumbers, counts, NUMBER } from '#ks/scripts/pr-checks.mts';

// Prints these values of a PR, for a Spec Estimate (plans/chores/C1293, plans/chores/C1447):
// - the lines, as the Size check counts them;
// - the test share;
// - the factor: the counted lines ÷ the Estimate of the Spec that the PR closes, with the
//   factor of that Estimate removed.
// It uses the fetch adapter, for a sandboxed local session.
// Usage: npm run spec:size:local -- <PR number>, with GH_TOKEN set.

type Deps = {
  exec: Parameters<typeof localGh>[2];
  git: (args: string[]) => string;
};

const format = (n: number): string => n.toLocaleString('en-US');

// N of the first `Estimate: about N lines` of a Spec body, divided by the `factor <f>` of the same
// line. The result is the table sum before the factor. N can hold commas. No `factor <f>` means 1.
const estimateOf = (body: string | undefined): number | undefined => {
  const match = /Estimate: about ([\d,]+) lines(.*)/.exec(body ?? '');

  if (!match) {
    return undefined;
  }

  const earlier = /factor (\d+(?:\.\d+)?)/.exec(match[2]);

  return Number(match[1].replaceAll(',', '')) / Number(earlier?.[1] ?? 1);
};

// The body of the one Spec that the PR closes; undefined for no `Closes #n`, two numbers or
// another issue Type.
const closedSpec = (gh: Gh, pr: string): string | undefined => {
  const { body } = JSON.parse(
    gh(['api', `repos/{owner}/{repo}/pulls/${pr}`])
  ) as { body: null | string };
  const numbers = closedNumbers(body ?? '');

  if (numbers.length !== 1) {
    return undefined;
  }

  const issue = JSON.parse(
    gh(['issue', 'view', numbers[0], '--json', 'body,issueType'])
  ) as { body: string; issueType: { name: string } | null };

  return issue.issueType?.name === 'Spec' ? issue.body : undefined;
};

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
    const estimate = estimateOf(closedSpec(local.gh, pr));
    const factor =
      estimate === undefined
        ? 'no factor'
        : `factor ${(counted / estimate).toFixed(2)}`;

    console.log(
      `${format(counted)} counted lines, ${format(tests)} test lines, test share ${Math.round((100 * tests) / counted)}%, ${factor}`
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
