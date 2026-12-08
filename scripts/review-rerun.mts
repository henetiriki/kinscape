import { execFileSync } from 'node:child_process';

import type { Gh } from '#ks/scripts/types.ts';

// Re-runs the failed `Review` job of the latest review run for a PR's head commit, when a re-run can
// help. The caller's `GH_TOKEN` is the only login: an empty one exits 1.
// Usage: node scripts/review-rerun.mts <PR number>, with GH_REPO or GITHUB_REPOSITORY naming the repo.
// Exit codes: 0 after a re-run, 2 with a line that says why there is no re-run, 1 for a failed call.
// It imports only Node built-ins and `scripts/` files, so main's copy runs with no `npm ci`.

type Job = { conclusion: null | string; id: number; name: string };

const NUMBER = /^[1-9]\d*$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const WORKFLOW = 'claude-code-review.yml';
const CLAUDE_JOB = 'Run Claude';
const REVIEW_JOB = 'Review';
const USAGE =
  'Usage: review-rerun <PR number>, with GH_REPO or GITHUB_REPOSITORY=<owner>/<repo> and GH_TOKEN set';

const json = <T,>(gh: Gh, path: string): T =>
  JSON.parse(gh(['api', path])) as T;

// The line that says why there is no re-run, or the job to re-run.
const decide = (
  gh: Gh,
  base: string,
  sha: string
): { id: number } | { line: string } => {
  const [latest] = json<{ workflow_runs: { id: number; status: string }[] }>(
    gh,
    `${base}/actions/workflows/${WORKFLOW}/runs?head_sha=${sha}&per_page=1`
  ).workflow_runs;

  if (latest === undefined) {
    return { line: 'The PR has no review run for its head commit.' };
  }

  if (latest.status !== 'completed') {
    return { line: 'The review run for the head commit is in progress.' };
  }

  const { jobs } = json<{ jobs: Job[] }>(
    gh,
    `${base}/actions/runs/${latest.id}/jobs`
  );
  const review = jobs.find(({ name }) => name === REVIEW_JOB);

  if (review?.conclusion === 'success') {
    return { line: 'Review is green.' };
  }

  if (review?.conclusion !== 'failure') {
    return {
      line: `Review is \`${review?.conclusion ?? 'missing'}\`, not failed, so there is nothing to re-run.`,
    };
  }

  return jobs.find(({ name }) => name === CLAUDE_JOB)?.conclusion === 'success'
    ? { id: review.id }
    : { line: 'Run Claude failed, so a full re-run is necessary.' };
};

export const run = (
  args: string[],
  env: Record<string, string | undefined>,
  gh: Gh,
  out: (text: string) => void
): number => {
  const [raw] = args;
  const repo = env.GH_REPO || env.GITHUB_REPOSITORY || '';

  if (!NUMBER.test(raw ?? '') || !REPO.test(repo) || !env.GH_TOKEN) {
    console.error(USAGE);

    return 1;
  }

  const base = `repos/${repo}`;

  try {
    const { head } = json<{ head: { sha: string } }>(
      gh,
      `${base}/pulls/${raw}`
    );
    const decision = decide(gh, base, head.sha);

    if ('line' in decision) {
      out(decision.line);

      return 2;
    }

    gh(['api', '-X', 'POST', `${base}/actions/jobs/${decision.id}/rerun`]);
    out('Re-ran the Review job.');

    return 0;
  } catch (error) {
    console.error(
      `The re-run failed: ${(error as Error).message.split('\n')[0]}.`
    );

    return 1;
  }
};

/* v8 ignore next 10 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(
    process.argv.slice(2),
    process.env,
    (args, input) =>
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep gh in a different folder
      execFileSync('gh', args, { encoding: 'utf8', input }),
    text => console.log(text)
  );
}
